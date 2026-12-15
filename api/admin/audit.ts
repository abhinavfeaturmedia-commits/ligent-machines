import { ensureAppSchema, getPool } from '../../server/db.js';
import { jsonResponse, requireStaffSession } from '../../server/security.js';

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'GET') {
      return jsonResponse({ error: 'Method not allowed' }, 405, {
        extraHeaders: { Allow: 'GET' },
      });
    }

    const sessionCheck = await requireStaffSession(request, {
      allowedRoles: ['Director', 'Admin'],
    });
    if ('errorResponse' in sessionCheck) {
      return sessionCheck.errorResponse;
    }

    try {
      await ensureAppSchema();
      const url = new URL(request.url, 'http://localhost');
      const limitParam = Number(url.searchParams.get('limit') || '120');
      const limit = Number.isFinite(limitParam)
        ? Math.max(10, Math.min(300, Math.floor(limitParam)))
        : 120;

      const { rows } = await getPool().query<{
        id: string;
        actor_id: string | null;
        actor_email: string | null;
        actor_role: string | null;
        action: string;
        details: Record<string, unknown> | null;
        ip_address: string | null;
        created_at: string;
      }>(
        `SELECT id, actor_id, actor_email, actor_role, action, details, ip_address, created_at
         FROM erp_audit_log
         ORDER BY id DESC
         LIMIT $1`,
        [limit]
      );

      return jsonResponse({
        logs: rows.map((r) => ({
          id: String(r.id),
          actorId: r.actor_id,
          actorEmail: r.actor_email || 'system',
          actorRole: r.actor_role || 'System',
          action: r.action,
          details: r.details || {},
          ipAddress: r.ip_address || '',
          createdAt: r.created_at,
        })),
      });
    } catch (err) {
      console.error('[Audit GET] Failed:', err);
      return jsonResponse({ error: 'Unable to load audit logs' }, 500);
    }
  },
};
