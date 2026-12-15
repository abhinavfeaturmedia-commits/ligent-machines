import {
  getAuth,
  isPrivateOrLoopbackHostname,
  StaffDivision,
  StaffRole,
  VALID_DIVISIONS,
  VALID_ROLES,
} from './auth.js';
import { ensureAppSchema, getPool } from './db.js';

export interface AuthenticatedStaffUser {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  assignedBusiness: StaffDivision;
  designation: string;
  avatar: string;
  isActive: boolean;
}

/** Extracts a safe client IP address from Vercel proxy headers. */
export function getSafeClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return request.headers.get('x-real-ip')?.slice(0, 64) || 'unknown';
}

/** Builds security headers required for internal JSON API responses. */
export function buildApiSecurityHeaders(options?: {
  clearSiteData?: boolean;
  extraHeaders?: Record<string, string>;
}): Record<string, string> {
  const headers: Record<string, string> = {
    'Cache-Control': 'no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    Vary: 'Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site',
    ...(options?.extraHeaders || {}),
  };

  if (options?.clearSiteData) {
    headers['Clear-Site-Data'] = '"cookies", "storage", "cache"';
  }

  return headers;
}

/** Returns a JSON Response with hardened API security headers attached. */
export function jsonResponse(
  payload: unknown,
  status = 200,
  options?: { clearSiteData?: boolean; extraHeaders?: Record<string, string> }
): Response {
  return Response.json(payload, {
    status,
    headers: buildApiSecurityHeaders(options),
  });
}

/** Parses a JSON request body into a plain object, returning null if malformed. */
export async function readJsonBody<T extends Record<string, unknown>>(
  request: Request
): Promise<T | null> {
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

function isAllowedOrigin(origin: string, requestUrl: URL): boolean {
  if (origin === requestUrl.origin) return true;
  try {
    const parsed = new URL(origin);
    const isHostedProd = process.env.VERCEL_ENV === 'production';

    if (parsed.protocol === 'https:') {
      if (parsed.hostname === 'ligent-machines.vercel.app') return true;
      if (/^ligent-machines(?:-[a-z0-9-]+)?-agx17\.vercel\.app$/.test(parsed.hostname)) {
        return true;
      }
      const vercelHosts = [
        process.env.VERCEL_URL,
        process.env.VERCEL_BRANCH_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
      ]
        .filter((h): h is string => Boolean(h && h.trim()))
        .map((h) => h.trim().toLowerCase());
      if (vercelHosts.includes(parsed.hostname.toLowerCase())) return true;

      const customOrigin = process.env.APP_ORIGIN?.trim();
      if (customOrigin && origin === customOrigin) return true;
    }

    if (!isHostedProd && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) {
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return true;
      }
      const isLocalDev =
        !process.env.VERCEL &&
        process.env.NODE_ENV !== 'production' &&
        process.env.VERCEL_ENV !== 'preview';
      if (isLocalDev && isPrivateOrLoopbackHostname(parsed.hostname)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Enforces Fetch Metadata (Sec-Fetch-Site) and Origin checks before any
 * auth/DB logic on mutating browser requests to stop CSRF and cross-site attacks.
 */
export function verifySameOriginMutation(request: Request): Response | null {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && !['same-origin', 'same-site', 'none'].includes(fetchSite)) {
    return jsonResponse({ error: 'Cross-site mutation rejected' }, 403);
  }

  const origin = request.headers.get('origin');
  const hostHeader = request.headers.get('host');
  const protoHeader = request.headers.get('x-forwarded-proto') || 'https';
  const fallbackBase = hostHeader ? `${protoHeader}://${hostHeader}` : 'https://ligent-machines.vercel.app';
  const reqUrl = new URL(request.url, fallbackBase);
  if (origin && !isAllowedOrigin(origin, reqUrl)) {
    return jsonResponse({ error: 'Untrusted request origin' }, 403);
  }

  return null;
}

export function normalizeRole(value: unknown): StaffRole {
  return VALID_ROLES.includes(value as StaffRole)
    ? (value as StaffRole)
    : 'Shop Supervisor';
}

export function normalizeDivision(value: unknown): StaffDivision {
  return VALID_DIVISIONS.includes(value as StaffDivision)
    ? (value as StaffDivision)
    : 'ALL';
}

export function buildAvatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Verifies the Better Auth session cookie and validates live user status, role,
 * and division from Neon Postgres.
 */
export async function requireStaffSession(
  request: Request,
  options?: { allowedRoles?: StaffRole[] }
): Promise<{ user: AuthenticatedStaffUser } | { errorResponse: Response }> {
  await ensureAppSchema();
  const auth = getAuth();
  const sessionResult = await auth.api.getSession({ headers: request.headers });

  if (!sessionResult?.user?.id) {
    return {
      errorResponse: jsonResponse({ error: 'Authentication required' }, 401),
    };
  }

  const { rows } = await getPool().query<{
    id: string;
    name: string;
    email: string;
    role: string;
    assignedBusiness: string;
    designation: string;
    avatar: string;
    isActive: boolean;
  }>(
    `SELECT id, name, email, role, "assignedBusiness", designation, avatar, "isActive"
     FROM "user" WHERE id = $1 LIMIT 1`,
    [sessionResult.user.id]
  );

  const dbUser = rows[0];
  if (!dbUser || dbUser.isActive === false) {
    return {
      errorResponse: jsonResponse(
        { error: 'Staff account is inactive or no longer exists' },
        403
      ),
    };
  }

  const user: AuthenticatedStaffUser = {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: normalizeRole(dbUser.role),
    assignedBusiness: normalizeDivision(dbUser.assignedBusiness),
    designation: dbUser.designation || 'Operations Staff',
    avatar: dbUser.avatar || buildAvatarInitials(dbUser.name),
    isActive: dbUser.isActive,
  };

  if (options?.allowedRoles && !options.allowedRoles.includes(user.role)) {
    return {
      errorResponse: jsonResponse(
        { error: 'You do not have permission for this action' },
        403
      ),
    };
  }

  return { user };
}

/** Appends a tamper-evident security or operational audit event to Neon Postgres. */
export async function logAuditEvent(entry: {
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    await getPool().query(
      `INSERT INTO erp_audit_log (actor_id, actor_email, actor_role, action, details, ip_address)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
      [
        entry.actorId ?? null,
        entry.actorEmail ?? null,
        entry.actorRole ?? null,
        entry.action,
        JSON.stringify(entry.details ?? {}),
        entry.ipAddress ?? null,
      ]
    );
  } catch (err) {
    console.error('[AuditLog] Failed to write audit entry:', err);
  }
}
