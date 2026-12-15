import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const DEV_API_ROUTES: Record<string, string> = {
  '/api/health': '/api/health.ts',
  '/api/bootstrap/setup': '/api/bootstrap/setup.ts',
  '/api/session/me': '/api/session/me.ts',
  '/api/account/change-password': '/api/account/change-password.ts',
  '/api/admin/users': '/api/admin/users.ts',
  '/api/admin/audit': '/api/admin/audit.ts',
  '/api/public/rfq': '/api/public/rfq.ts',
  '/api/workspace/state': '/api/workspace/state.ts',
  '/api/ai/settings': '/api/ai/settings.ts',
  '/api/ai/extract-rfq': '/api/ai/extract-document.ts',
  '/api/ai/extract-document': '/api/ai/extract-document.ts',
};

function localApiBridgePlugin(): Plugin {
  return {
    name: 'ligent-local-api-bridge',
    configureServer(server) {
      // Load .env.local so local `npm run dev` reaches Neon Postgres & Better Auth
      const envLocalPath = resolve(process.cwd(), '.env.local');
      if (existsSync(envLocalPath) && typeof process.loadEnvFile === 'function') {
        try {
          process.loadEnvFile(envLocalPath);
        } catch {
          // Ignore if already loaded
        }
      }

      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '/';
        const pathname = rawUrl.split('?')[0];

        let targetModulePath: string | null = null;
        if (pathname === '/api/auth' || pathname.startsWith('/api/auth/')) {
          targetModulePath = '/api/auth.ts';
        } else if (DEV_API_ROUTES[pathname]) {
          targetModulePath = DEV_API_ROUTES[pathname];
        }

        if (!targetModulePath) {
          return next();
        }

        try {
          const mod = await server.ssrLoadModule(targetModulePath);
          const handler = mod?.default?.fetch;
          if (typeof handler !== 'function') {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: 'API handler not found' }));
            return;
          }

          const method = (req.method || 'GET').toUpperCase();
          const hasBody = !['GET', 'HEAD'].includes(method);
          const chunks: Buffer[] = [];
          if (hasBody) {
            await new Promise<void>((resolveBody, rejectBody) => {
              req.on('data', (c: Buffer) => chunks.push(c));
              req.on('end', () => resolveBody());
              req.on('error', rejectBody);
            });
          }

          const host = req.headers.host || 'localhost:3000';
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (Array.isArray(v)) {
              v.forEach((val) => headers.append(k, val));
            } else if (typeof v === 'string') {
              headers.set(k, v);
            }
          }

          const bodyBuf = Buffer.concat(chunks);
          const webRequest = new Request(`http://${host}${rawUrl}`, {
            method,
            headers,
            body: hasBody && bodyBuf.length > 0 ? bodyBuf : undefined,
          });

          const webResponse: Response = await handler(webRequest);
          res.statusCode = webResponse.status;

          const setCookies =
            typeof webResponse.headers.getSetCookie === 'function'
              ? webResponse.headers.getSetCookie()
              : [];

          webResponse.headers.forEach((value, key) => {
            if (key.toLowerCase() === 'set-cookie') return;
            res.setHeader(key, value);
          });
          if (setCookies.length > 0) {
            res.setHeader('Set-Cookie', setCookies);
          }

          const respBuf = Buffer.from(await webResponse.arrayBuffer());
          res.end(respBuf);
        } catch (err) {
          console.error('[Local API Bridge] Error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Local API execution error' }));
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApiBridgePlugin()],
  define: {
    'import.meta.env.VITE_VERCEL_ENV': JSON.stringify(
      process.env.VITE_VERCEL_ENV || process.env.VERCEL_ENV || ''
    ),
    'import.meta.env.VITE_VERCEL_URL': JSON.stringify(
      process.env.VITE_VERCEL_URL || process.env.VERCEL_URL || ''
    ),
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('/node_modules/')) return undefined;
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(normalized)) {
            return 'react-vendor';
          }
          if (normalized.includes('/node_modules/better-auth/')) {
            return 'auth-vendor';
          }
          if (normalized.includes('/node_modules/pdfjs-dist/')) {
            return 'pdf-vendor';
          }
          if (normalized.includes('/node_modules/xlsx/')) {
            return 'xlsx-vendor';
          }
          if (normalized.includes('/node_modules/mammoth/')) {
            return 'docx-vendor';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: true,
    port: 3000,
    open: false,
  },
});
