import { betterAuth } from 'better-auth';
import { waitUntil } from '@vercel/functions';
import { getPool } from './db.js';

export const VALID_ROLES = [
  'Director',
  'Project Manager',
  'Shop Supervisor',
  'Procurement Officer',
  'Storekeeper',
  'Finance Lead',
  'Sales Lead',
  'Admin',
] as const;

export const VALID_DIVISIONS = [
  'ALL',
  'Civil Construction',
  'Machine Repair & Selling',
  'Fabrication',
  'Machine Shop',
] as const;

export type StaffRole = (typeof VALID_ROLES)[number];
export type StaffDivision = (typeof VALID_DIVISIONS)[number];

const PRIVATE_IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/** Returns true for loopback, mDNS `.local`, or RFC-1918/link-local private IPv4 hostnames. */
export function isPrivateOrLoopbackHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return false;
  if (host === 'localhost' || host === '::1' || host === '[::1]') return true;
  if (host.endsWith('.local') && /^[a-z0-9-]+\.local$/.test(host)) return true;

  const match = PRIVATE_IPV4_RE.exec(host);
  if (!match) return false;

  const octets = match.slice(1).map(Number);
  if (octets.some((n) => n < 0 || n > 255)) return false;

  const [a, b] = octets;
  if (a === 127 || a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

function buildAuthInstance() {
  const isProdOrVercel =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL) ||
    process.env.VERCEL_ENV === 'production' ||
    process.env.VERCEL_ENV === 'preview';

  const rawConfiguredBaseUrl = process.env.BETTER_AUTH_URL?.trim();
  const configuredBaseUrl = (() => {
    if (!rawConfiguredBaseUrl) return undefined;
    try {
      const parsed = new URL(rawConfiguredBaseUrl);
      if (isProdOrVercel && isPrivateOrLoopbackHostname(parsed.hostname)) {
        return undefined;
      }
      return parsed.origin;
    } catch {
      return undefined;
    }
  })();

  const extraOrigin = process.env.APP_ORIGIN?.trim();
  const extraOriginHost = (() => {
    if (!extraOrigin) return undefined;
    try {
      return new URL(extraOrigin).host;
    } catch {
      return undefined;
    }
  })();
  const isHostedProduction = process.env.VERCEL_ENV === 'production';

  const staticTrustedOrigins = [
    'https://ligent-machines.vercel.app',
    'https://ligent-machines-agx17.vercel.app',
    'https://ligent-machines-*-agx17.vercel.app',
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_BRANCH_URL ? [`https://${process.env.VERCEL_BRANCH_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
    ...(!isHostedProduction
      ? ['http://localhost:*', 'http://127.0.0.1:*', 'http://localhost:3000', 'http://127.0.0.1:3000']
      : []),
    ...(configuredBaseUrl ? [configuredBaseUrl] : []),
    ...(extraOrigin ? [extraOrigin] : []),
  ];

  // In local dev (`vite --host`), allow same-host private LAN IP origins (e.g. http://192.168.1.7:3000)
  // while keeping hosted Vercel production/preview strict.
  const resolveTrustedOrigins = (request?: Request): string[] => {
    if (isProdOrVercel || isHostedProduction || !request) {
      return staticTrustedOrigins;
    }

    const reqHostHeader = request.headers.get('host')?.trim().toLowerCase();
    let expectedHost = reqHostHeader;
    if (!expectedHost) {
      try {
        expectedHost = new URL(request.url).host.toLowerCase();
      } catch {
        expectedHost = undefined;
      }
    }

    const localOrigins: string[] = [];
    for (const raw of [request.headers.get('origin'), request.headers.get('referer')]) {
      if (!raw) continue;
      try {
        const parsed = new URL(raw);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
        if (!isPrivateOrLoopbackHostname(parsed.hostname)) continue;
        if (expectedHost && parsed.host.toLowerCase() !== expectedHost) continue;
        if (!localOrigins.includes(parsed.origin)) {
          localOrigins.push(parsed.origin);
        }
      } catch {
        // Ignore malformed header values
      }
    }

    return localOrigins.length > 0
      ? [...staticTrustedOrigins, ...localOrigins]
      : staticTrustedOrigins;
  };

  return betterAuth({
    appName: 'Ligent Machines ERP',
    basePath: '/api/auth',
    baseURL: configuredBaseUrl || {
      allowedHosts: [
        'ligent-machines.vercel.app',
        'ligent-machines-agx17.vercel.app',
        'ligent-machines-*-agx17.vercel.app',
        ...(process.env.VERCEL_URL ? [process.env.VERCEL_URL] : []),
        ...(process.env.VERCEL_BRANCH_URL ? [process.env.VERCEL_BRANCH_URL] : []),
        ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
          ? [process.env.VERCEL_PROJECT_PRODUCTION_URL]
          : []),
        ...(extraOriginHost ? [extraOriginHost] : []),
        ...(!isProdOrVercel
          ? ['localhost:*', '127.0.0.1:*', '192.168.*.*:*', '10.*.*.*:*', '172.*.*.*:*']
          : !isHostedProduction
            ? ['localhost:*', '127.0.0.1:*', 'localhost:3000', '127.0.0.1:3000']
            : []),
      ],
      fallback: 'https://ligent-machines.vercel.app',
      protocol: isProdOrVercel ? 'https' : 'auto',
    },
    secret: process.env.BETTER_AUTH_SECRET,
    database: getPool(),
    trustedOrigins: resolveTrustedOrigins,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
    },
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: true,
          defaultValue: 'Shop Supervisor',
          input: false,
        },
        assignedBusiness: {
          type: 'string',
          required: true,
          defaultValue: 'ALL',
          input: false,
        },
        designation: {
          type: 'string',
          required: true,
          defaultValue: 'Operations Staff',
          input: false,
        },
        avatar: {
          type: 'string',
          required: true,
          defaultValue: 'LM',
          input: false,
        },
        isActive: {
          type: 'boolean',
          required: true,
          defaultValue: true,
          input: false,
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: false,
      },
    },
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 40,
      customRules: {
        '/sign-in/email': {
          window: 60,
          max: 8,
        },
        '/change-password': {
          window: 60,
          max: 10,
        },
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const { rows } = await getPool().query<{ isActive: boolean }>(
              `SELECT "isActive" FROM "user" WHERE id = $1 LIMIT 1`,
              [session.userId]
            );
            if (!rows[0] || rows[0].isActive === false) {
              return false;
            }
          },
        },
      },
    },
    advanced: {
      trustedProxyHeaders: true,
      useSecureCookies: isProdOrVercel,
      cookiePrefix: 'ligent_auth',
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      },
      backgroundTasks: {
        handler: waitUntil,
      },
    },
  });
}

let cachedAuth: ReturnType<typeof buildAuthInstance> | null = null;

/** Returns the singleton Better Auth server instance lazily initialized at runtime. */
export function getAuth() {
  if (!cachedAuth) {
    cachedAuth = buildAuthInstance();
  }
  return cachedAuth;
}
