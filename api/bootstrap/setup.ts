import { ensureAppSchema, getPool } from '../../server/db.js';
import {
  buildAvatarInitials,
  jsonResponse,
  logAuditEvent,
  getSafeClientIp,
  readJsonBody,
  verifySameOriginMutation,
} from '../../server/security.js';
import { getAuth } from '../../server/auth.js';
import { createCleanWorkspaceSnapshot } from '../../server/workspaceDefaults.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function handleGet(): Promise<Response> {
  try {
    await ensureAppSchema();
    const { rows } = await getPool().query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM "user"`
    );
    return jsonResponse({
      needsSetup: (rows[0]?.cnt ?? 0) === 0,
      databaseReady: true,
    });
  } catch (err) {
    console.error('[Bootstrap GET] Failed:', err);
    return jsonResponse({ error: 'Database connection check failed' }, 503);
  }
}

async function handlePost(request: Request): Promise<Response> {
  const originError = verifySameOriginMutation(request);
  if (originError) return originError;

  const body = await readJsonBody<{
    name?: string;
    email?: string;
    password?: string;
    designation?: string;
  }>(request);
  if (!body) {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const name = (body.name || '').trim();
  const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';
  const designation =
    (body.designation || '').trim() || 'Managing Director (Executive Group Head)';

  if (name.length < 2 || name.length > 100) {
    return jsonResponse({ error: 'Please enter a full name (at least 2 characters).' }, 400);
  }
  if (!EMAIL_RE.test(email) || email.length > 180) {
    return jsonResponse({ error: 'Please enter a valid corporate email address.' }, 400);
  }
  if (password.length < 8 || password.length > 128) {
    return jsonResponse({ error: 'Password must be between 8 and 128 characters.' }, 400);
  }

  try {
    await ensureAppSchema();
    const pool = getPool();
    const client = await pool.connect();

    let locked = false;
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(8842101)');

      const countRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM "user"`
      );
      if ((countRes.rows[0]?.cnt ?? 0) > 0) {
        locked = true;
        await client.query('ROLLBACK');
      } else {
        await client.query(
          `INSERT INTO erp_workspace_state (id, data, version, updated_by)
           VALUES ('main', $1::jsonb, 1, $2)
           ON CONFLICT (id) DO NOTHING`,
          [JSON.stringify(createCleanWorkspaceSnapshot()), email]
        );
        await client.query('COMMIT');
      }
    } catch (txErr) {
      await client.query('ROLLBACK').catch(() => {});
      throw txErr;
    } finally {
      client.release();
    }

    if (locked) {
      return jsonResponse(
        {
          error:
            'Initial setup is already completed and locked. Please sign in with an existing staff account.',
        },
        403
      );
    }

    const auth = getAuth();
    const ctx = await auth.$context;

    // Double check again before creating via Better Auth adapter
    const existingCount = await ctx.internalAdapter.countTotalUsers();
    if (existingCount > 0) {
      return jsonResponse(
        { error: 'Initial setup is already completed and locked.' },
        403
      );
    }

    const passwordHash = await ctx.password.hash(password);
    const createdUser = await ctx.internalAdapter.createUser(
      {
        name,
        email,
        emailVerified: true,
        role: 'Director',
        assignedBusiness: 'ALL',
        designation,
        avatar: buildAvatarInitials(name),
        isActive: true,
      },
      { method: 'admin' }
    );

    await ctx.internalAdapter.linkAccount({
      userId: createdUser.id,
      accountId: createdUser.id,
      providerId: 'credential',
      password: passwordHash,
    });

    await logAuditEvent({
      actorId: createdUser.id,
      actorEmail: email,
      actorRole: 'Director',
      action: 'first_admin_bootstrap',
      details: { designation },
      ipAddress: getSafeClientIp(request),
    });

    return jsonResponse(
      {
        ok: true,
        user: {
          id: createdUser.id,
          name: createdUser.name,
          email: createdUser.email,
          role: 'Director',
          assignedBusiness: 'ALL',
          designation,
          avatar: buildAvatarInitials(name),
        },
      },
      201
    );
  } catch (err) {
    console.error('[Bootstrap POST] Failed:', err);
    return jsonResponse({ error: 'Unable to complete initial setup' }, 500);
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === 'GET') return handleGet();
    if (request.method === 'POST') return handlePost(request);
    return jsonResponse({ error: 'Method not allowed' }, 405, {
      extraHeaders: { Allow: 'GET, POST' },
    });
  },
};
