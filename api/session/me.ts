import { ensureAppSchema, getPool } from '../../server/db.ts';
import { getAuth } from '../../server/auth.ts';
import {
  buildAvatarInitials,
  jsonResponse,
  normalizeDivision,
  normalizeRole,
} from '../../server/security.ts';

async function handleGet(request: Request): Promise<Response> {
  try {
    await ensureAppSchema();
    const pool = getPool();

    const countRes = await pool.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM "user"`
    );
    const needsSetup = (countRes.rows[0]?.cnt ?? 0) === 0;

    if (needsSetup) {
      return jsonResponse({
        authenticated: false,
        needsSetup: true,
        user: null,
      });
    }

    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      return jsonResponse({
        authenticated: false,
        needsSetup: false,
        user: null,
      });
    }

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
