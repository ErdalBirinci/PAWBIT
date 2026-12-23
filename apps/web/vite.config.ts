import { createReadStream, copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Launch film deliverables live in docs/assets and are served under /media/.
const FILM_SOURCE_DIR = fileURLToPath(new URL('../../docs/assets/', import.meta.url));
const FILM_FILES: Record<string, string> = {
  'pawbit-film-120s.mp4': 'video/mp4',
  'pawbit-film-120s-poster.jpg': 'image/jpeg',
  'pawbit-film-120s-credits.md': 'text/markdown; charset=utf-8',
};

function filmAssets(): Plugin {
  let outDir = 'dist';
  return {
    name: 'pawbit-film-assets',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url || '').split('?')[0];
        const match = /^\/media\/([\w.-]+)$/.exec(path);
        const type = match ? FILM_FILES[match[1]] : undefined;
        if (!match || !type) return next();
        const file = join(FILM_SOURCE_DIR, match[1]);
        if (!existsSync(file)) return next();
        const { size } = statSync(file);
        res.setHeader('Content-Type', type);
        res.setHeader('Accept-Ranges', 'bytes');
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
        if (range && (range[1] || range[2])) {
          const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
          const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
          if (start > end || start >= size) {
            res.statusCode = 416;
            res.setHeader('Content-Range', `bytes */${size}`);
            res.end();
            return;
          }
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
          res.setHeader('Content-Length', end - start + 1);
          createReadStream(file, { start, end }).pipe(res);
          return;
        }
        res.setHeader('Content-Length', size);
        createReadStream(file).pipe(res);
      });
    },
    writeBundle() {
      mkdirSync(join(outDir, 'media'), { recursive: true });
      for (const name of Object.keys(FILM_FILES)) {
        const source = join(FILM_SOURCE_DIR, name);
        if (existsSync(source)) copyFileSync(source, join(outDir, 'media', name));
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  // VITE_BASE lets the GitHub Pages workflow serve the app under /PAWBIT/.
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    base: env.VITE_BASE || '/',
    plugins: [react(), tailwindcss(), filmAssets()],
    server: {
      port: 5173,
      host: '127.0.0.1',
      proxy: {
        '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false },
      },
    },
    preview: { port: 4173, host: '127.0.0.1' },
    build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  };
});
