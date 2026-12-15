import { routes, type VercelConfig } from '@vercel/config/v1';

export const config: VercelConfig = {
  framework: 'vite',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  trailingSlash: false,
  fluid: true,
  rewrites: [
    routes.rewrite('/api/auth/(.*)', '/api/auth?__ba_path=$1'),
    routes.rewrite('/api/ai/extract-rfq', '/api/ai/extract-document'),
    routes.rewrite('/((?!api/).*)', '/index.html'),
  ],
  headers: [
    routes.cacheControl('/assets/(.*)', {
      public: true,
      maxAge: '1year',
      immutable: true,
    }),
    routes.cacheControl('/website_images/(.*)', {
      public: true,
      maxAge: '1day',
      staleWhileRevalidate: '7days',
    }),
    routes.header('/api/(.*)', [
      { key: 'Cache-Control', value: 'no-store, max-age=0' },
      { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
    ]),
    routes.header('/(.*)', [
      { key: 'Strict-Transport-Security', value: 'max-age=300; includeSubDomains' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=()' },
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
      {
        key: 'Content-Security-Policy',
        value:
          "default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self' data: blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
      },
    ]),
  ],
};
