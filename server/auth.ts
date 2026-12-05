import { betterAuth } from 'better-auth';
import { waitUntil } from '@vercel/functions';
import { getPool } from './db.ts';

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

function buildAuthInstance() {
  const isProdOrVercel =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL) ||
    process.env.VERCEL_ENV === 'production' ||
    process.env.VERCEL_ENV === 'preview';

  const configuredBaseUrl = process.env.BETTER_AUTH_URL?.trim();
  const extraOrigin = process.env.APP_ORIGIN?.trim();
  const isHostedProduction = process.env.VERCEL_ENV === 'production';

  const trustedOrigins = [
    'https://ligent-machines.vercel.app',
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

  return betterAuth({
    appName: 'Ligent Machines ERP',
    basePath: '/api/auth',
    baseURL: configuredBaseUrl || {
      allowedHosts: [
        'ligent-machines.vercel.app',
        'ligent-machines-*-agx17.vercel.app',
        ...(process.env.VERCEL_URL ? [process.env.VERCEL_URL] : []),
        ...(process.env.VERCEL_BRANCH_URL ? [process.env.VERCEL_BRANCH_URL] : []),
        ...(!isHostedProduction ? ['localhost:*', '127.0.0.1:*', 'localhost:3000', '127.0.0.1:3000'] : []),
      ],
      fallback: 'https://ligent-machines.vercel.app',
      protocol: isProdOrVercel ? 'https' : 'auto',
    },
    secret: process.env.BETTER_AUTH_SECRET,
    database: getPool(),
    trustedOrigins,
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
        enabled: true,
        maxAge: 5 * 60,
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
