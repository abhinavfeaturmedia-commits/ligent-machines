import { Pool } from 'pg';
import { attachDatabasePool } from '@vercel/functions';

let pool: Pool | null = null;
let schemaReadyPromise: Promise<void> | null = null;

/**
 * Lazily returns the shared Postgres connection pool and attaches it to
 * Vercel Fluid Compute lifecycle management so idle connections close cleanly.
 */
export function getPool(): Pool {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not configured.');
  }

  pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 15_000,
  });

  attachDatabasePool(pool);
  return pool;
}

/**
 * Ensures Better Auth and Ligent ERP core tables exist in Neon Postgres.
 * Uses a single cached promise per warm runtime instance.
 */
export async function ensureAppSchema(): Promise<void> {
  if (schemaReadyPromise) return schemaReadyPromise;

  schemaReadyPromise = (async () => {
    const db = getPool();
    await db.query(`
      CREATE TABLE IF NOT EXISTS "user" (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        "emailVerified" BOOLEAN NOT NULL DEFAULT FALSE,
        image TEXT,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        role TEXT NOT NULL DEFAULT 'Shop Supervisor',
        "assignedBusiness" TEXT NOT NULL DEFAULT 'ALL',
        designation TEXT NOT NULL DEFAULT 'Operations Staff',
        avatar TEXT NOT NULL DEFAULT 'LM',
        "isActive" BOOLEAN NOT NULL DEFAULT TRUE
      );

      CREATE TABLE IF NOT EXISTS "session" (
        id TEXT PRIMARY KEY,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        token TEXT NOT NULL UNIQUE,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "ipAddress" TEXT,
        "userAgent" TEXT,
        "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "account" (
        id TEXT PRIMARY KEY,
        "accountId" TEXT NOT NULL,
        "providerId" TEXT NOT NULL,
        "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        "accessToken" TEXT,
        "refreshToken" TEXT,
        "idToken" TEXT,
        "accessTokenExpiresAt" TIMESTAMPTZ,
        "refreshTokenExpiresAt" TIMESTAMPTZ,
        scope TEXT,
        password TEXT,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS "verification" (
        id TEXT PRIMARY KEY,
        identifier TEXT NOT NULL,
        value TEXT NOT NULL,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS "rateLimit" (
        id TEXT PRIMARY KEY,
        key TEXT NOT NULL UNIQUE,
        count INTEGER NOT NULL,
        "lastRequest" BIGINT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_session_token ON "session"(token);
      CREATE INDEX IF NOT EXISTS idx_session_user_id ON "session"("userId");
      CREATE INDEX IF NOT EXISTS idx_account_user_id ON "account"("userId");

      CREATE TABLE IF NOT EXISTS erp_workspace_state (
        id TEXT PRIMARY KEY,
        data JSONB NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        updated_by TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS erp_public_rfqs (
        id TEXT PRIMARY KEY,
        company_name TEXT NOT NULL,
        contact_person TEXT NOT NULL DEFAULT 'Industrial Buyer',
        email TEXT NOT NULL,
        phone TEXT,
        vertical TEXT NOT NULL,
        selected_services JSONB NOT NULL DEFAULT '[]'::jsonb,
        notes TEXT,
        lead_id TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS erp_audit_log (
        id BIGSERIAL PRIMARY KEY,
        actor_id TEXT,
        actor_email TEXT,
        actor_role TEXT,
        action TEXT NOT NULL,
        details JSONB,
        ip_address TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS erp_ai_settings (
        id TEXT PRIMARY KEY DEFAULT 'default',
        openrouter_api_key TEXT NOT NULL DEFAULT '',
        selected_model TEXT NOT NULL DEFAULT 'google/gemma-4-31b-it:free',
        routing_mode TEXT NOT NULL DEFAULT 'auto_by_file',
        free_models_only BOOLEAN NOT NULL DEFAULT TRUE,
        auto_extract_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        updated_by TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      ALTER TABLE erp_ai_settings
        ADD COLUMN IF NOT EXISTS routing_mode TEXT NOT NULL DEFAULT 'auto_by_file';
    `);
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });

  return schemaReadyPromise;
}
