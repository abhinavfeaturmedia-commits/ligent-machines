export type AppEnvironment = 'development' | 'preview' | 'production';

function resolveEnvironment(): AppEnvironment {
  const raw = (
    import.meta.env.VITE_APP_ENV ||
    import.meta.env.VITE_VERCEL_ENV ||
    import.meta.env.MODE ||
    'development'
  ).toLowerCase();

  if (raw === 'production') return 'production';
  if (raw === 'preview' || raw === 'staging') return 'preview';
  return 'development';
}

export const appEnv = {
  environment: resolveEnvironment(),
  appName: import.meta.env.VITE_APP_NAME || 'Ligent Machines CRM & ERP',
  enableDemoTools: (import.meta.env.VITE_ENABLE_DEMO_TOOLS ?? 'true') !== 'false',
  isVercel: Boolean(import.meta.env.VITE_VERCEL_ENV),
  vercelUrl: import.meta.env.VITE_VERCEL_URL || '',
} as const;
