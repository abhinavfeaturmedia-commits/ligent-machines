import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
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
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'icons-vendor': ['lucide-react'],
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
