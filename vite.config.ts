import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };
import { buildServiceWorker } from './build/service-worker.ts';

const page = (path: string) => resolve(import.meta.dirname, path);

/** Writes `sw.js` after the build so it can precache every emitted file (bundles and `public/`). */
function serviceWorker(): Plugin {
  return {
    name: 'web-stuff-service-worker',
    apply: 'build',
    writeBundle({ dir }) {
      if (!dir) return;
      const files = new Map<string, Buffer>();
      const walk = (sub: string) => {
        for (const entry of readdirSync(join(dir, sub), { withFileTypes: true })) {
          const path = sub ? `${sub}/${entry.name}` : entry.name;
          if (entry.isDirectory()) walk(path);
          else files.set(path, readFileSync(join(dir, path)));
        }
      };
      walk('');
      writeFileSync(join(dir, 'sw.js'), buildServiceWorker(files));
    },
  };
}

export default defineConfig({
  plugins: [serviceWorker()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  // Relative base so the build works under any path, e.g. https://<user>.github.io/web-stuff/
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: page('index.html'),
        audio: page('audio-visualizer-from-microphone/index.html'),
        network: page('network-tools/index.html'),
        camera: page('camera-utils/index.html'),
      },
    },
  },
  server: {
    open: true,
  },
  test: {
    include: ['**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
  },
});
