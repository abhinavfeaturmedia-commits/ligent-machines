import { getPool } from '../server/db.js';
import { buildApiSecurityHeaders } from '../server/security.js';

export default {
  async fetch(): Promise<Response> {
    const env = process?.env ?? {};
    let databaseStatus: 'connected' | 'unconfigured' | 'error' = 'unconfigured';

    if (env.DATABASE_URL) {
      try {
        await getPool().query('SELECT 1');
        databaseStatus = 'connected';
      } catch (err) {
        console.error('[Health] Database ping failed:', err);
        databaseStatus = 'error';
      }
    }

    const healthy = databaseStatus === 'connected';
    return Response.json(
      {
        ok: healthy,
        service: 'ligent-machines-crm-erp',
        environment: env.VERCEL_ENV || env.NODE_ENV || 'development',
        region: env.VERCEL_REGION || 'local',
        database: databaseStatus,
        nodeVersion: process?.version || null,
        timestamp: new Date().toISOString(),
      },
      {
        status: healthy ? 200 : 503,
        headers: buildApiSecurityHeaders(),
      }
    );
  },
};
