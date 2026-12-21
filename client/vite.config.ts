import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Keep /admin out of search engines when served by Vite (dev and preview). */
function noIndexAdmin(): Plugin {
  const mw = (req: { url?: string }, res: { setHeader(k: string, v: string): void }, next: () => void) => {
    if (req.url?.startsWith('/admin')) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  };
  return {
    name: 'no-index-admin',
    configureServer: (server) => void server.middlewares.use(mw),
    configurePreviewServer: (server) => void server.middlewares.use(mw),
  };
}

export default defineConfig({
  plugins: [react(), noIndexAdmin()],
  server: {
    port: 5173,
    strictPort: true,
    // Same-origin in development: the browser talks to Vite, Vite forwards /api.
    proxy: { '/api': { target: 'http://127.0.0.1:4000', changeOrigin: false } },
  },
  preview: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:4000', changeOrigin: false } },
  },
});
