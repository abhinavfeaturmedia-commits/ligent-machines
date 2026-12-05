/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_ENV?: 'development' | 'preview' | 'production' | string;
  readonly VITE_APP_NAME?: string;
  readonly VITE_ENABLE_DEMO_TOOLS?: string;
  readonly VITE_VERCEL_ENV?: string;
  readonly VITE_VERCEL_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
