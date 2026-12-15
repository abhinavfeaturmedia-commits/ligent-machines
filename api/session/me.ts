import { ensureAppSchema, getPool } from '../../server/db.js';
import { getAuth } from '../../server/auth.js';
import {
  buildAvatarInitials,
  jsonResponse,
  normalizeDivision,
  normalizeRole,
} from '../../server/security.js';

// Warm-container cache: once users exist, unauthenticated background checks skip Postgres & Better Auth.
let hasConfiguredUsersCache = false;

async function checkAnyUserExists(pool: ReturnType<typeof getPool>): Promise<boolean> {
  const existsRes = await pool.query<{ has_users: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM "user" LIMIT 1) AS has_users`
  );
  const hasUsers = Boolean(existsRes.rows[0]?.has_users);
  hasConfiguredUsersCache = hasUsers;
  return hasUsers;
}

async function handleGet(request: Request): Promise<Response> {
  try {
    const cookieHeader = request.headers.get('cookie') || '';
    const hasSessionCookie = cookieHeader.includes('ligent_auth');
    const url = new URL(request.url, 'http://localhost');
    const includeSetup = url.searchParams.get('includeSetup') === '1';

    if (!hasSessionCookie) {
      if (hasConfiguredUsersCache && !includeSetup) {
        return jsonResponse({
          authenticated: false,
          needsSetup: false,
          user: null,
        });
      }

      await ensureAppSchema();
      const pool = getPool();
      const hasUsers = await checkAnyUserExists(pool);
      return jsonResponse({
        authenticated: false,
        needsSetup: !hasUsers,
        user: null,
      });
    }

    await ensureAppSchema();
    const pool = getPool();

    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      const hasUsers =
        hasConfiguredUsersCache && !includeSetup ? true : await checkAnyUserExists(pool);
      return jsonResponse({
        authenticated: false,
        needsSetup: !hasUsers,
        user: null,
      });
    }

    hasConfiguredUsersCache = true;

    const userRes = await pool.query<{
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
      [session.user.id]
    );

    const dbUser = userRes.rows[0];
    if (!dbUser || dbUser.isActive === false) {
      return jsonResponse({
        authenticated: false,
        needsSetup: false,
        user: null,
      });
    }

    return jsonResponse({
      authenticated: true,
      needsSetup: false,
      user: {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        role: normalizeRole(dbUser.role),
        assignedBusiness: normalizeDivision(dbUser.assignedBusiness),
        designation: dbUser.designation || 'Operations Staff',
        avatar: dbUser.avatar || buildAvatarInitials(dbUser.name),
        isActive: dbUser.isActive,
      },
    });
  } catch (err) {
    console.error('[Session GET] Failed:', err);
    return jsonResponse(
      { error: 'Unable to verify session' },
      500
    );
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === 'GET') return handleGet(request);
    return jsonResponse({ error: 'Method not allowed' }, 405, {
      extraHeaders: { Allow: 'GET' },
    });
  },
};
