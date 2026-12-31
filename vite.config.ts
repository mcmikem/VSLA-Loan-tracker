import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {defineConfig, type Plugin} from 'vite';

/**
 * Two entry points:
 *  /      → index.html, the static marketing landing page (no JS framework,
 *           no app bundle, CSP-safe: Tailwind is compiled, icons self-hosted)
 *  /app   → app.html, the group tool SPA (the only page that loads the app)
 * So a visitor who never joins a group never downloads the ledger app.
 */
function appRoute(): Plugin {
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    const url = (req.url || '').split('?')[0];
    if (url === '/app' || url === '/app/') {
      req.url = '/app.html';
    }
    next();
  };
  return {
    name: 'vsla-app-route',
    // Dev server (`vite`) and `vite preview` both mirror the production
    // rewrite, so /app is testable locally exactly as it behaves on Vercel.
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

/**
 * Tells the service worker which files this build made, so it can save all of
 * them on the first visit. Without the list, only screens already opened work
 * offline.
 */
function precacheList(): Plugin {
  let outDir = 'dist';
  let files: string[] = [];
  return {
    name: 'vsla-precache-list',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    writeBundle(_options, bundle) {
      // the landing page's stylesheet is not part of the app
      files = Object.keys(bundle).filter((f) => f.startsWith('assets/') && !/^assets\/index-.*\.css$/.test(f));
    },
    closeBundle() {
      const sw = path.join(outDir, 'sw.js');
      if (!files.length || !fs.existsSync(sw)) return;
      const list = files.map((f) => `/${f}`).sort();
      const build = crypto.createHash('sha256').update(list.join()).digest('hex').slice(0, 10);
      const source = fs
        .readFileSync(sw, 'utf8')
        .replace("const BUILD = 'dev';", `const BUILD = '${build}';`)
        .replace('const PRECACHE = [];', `const PRECACHE = ${JSON.stringify(list)};`);
      fs.writeFileSync(sw, source);
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), appRoute(), precacheList()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        input: {
          index: path.resolve(__dirname, 'index.html'),
          app: path.resolve(__dirname, 'app.html'),
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
