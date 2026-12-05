declare const process:
  | {
      version?: string;
      env?: Record<string, string | undefined>;
    }
  | undefined;

export default {
  fetch(): Response {
    const env = process?.env ?? {};
    return Response.json(
      {
        ok: true,
        service: 'ligent-machines-crm-erp',
        environment: env.VERCEL_ENV || env.NODE_ENV || 'development',
        appEnv: env.VITE_APP_ENV || env.VERCEL_ENV || 'development',
        region: env.VERCEL_REGION || 'local',
        deploymentUrl: env.VERCEL_URL || null,
        nodeVersion: process?.version || null,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-cache, max-age=0, must-revalidate',
        },
      }
    );
  },
};
