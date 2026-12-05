import { routes, type VercelConfig } from '@vercel/config/v1';

export const config: VercelConfig = {
  framework: 'vite',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  trailingSlash: false,
  fluid: true,
  rewrites: [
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
    routes.header('/(.*)', [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=()' },
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
      {
        key: 'Content-Security-Policy',
        value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
      },
    ]),
  ],
};
