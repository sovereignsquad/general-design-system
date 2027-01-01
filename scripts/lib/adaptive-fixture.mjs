// Builds scripts/fixtures/adaptive-layout from the built packages and serves it, and the screens it is checked on.
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { build, preview } from 'vite';

const ROOT = process.cwd();

export const ADAPTIVE_SIZES = [
  { name: 'phone upright', width: 390, height: 844, layout: 'stack' },
  { name: 'phone sideways', width: 844, height: 390, layout: 'split' },
  { name: 'small phone sideways', width: 667, height: 375, layout: 'split' },
  { name: 'tablet upright', width: 820, height: 1180, layout: 'split' },
  { name: 'tablet sideways', width: 1180, height: 820, layout: 'full' },
  { name: 'desktop', width: 1440, height: 900, layout: 'full', touch: false },
];

/** Needs the packages built first (npm run build). */
export async function serveAdaptiveFixture(port) {
  const coreDist = join(ROOT, 'packages/gds-core/dist/index.mjs');
  if (!existsSync(coreDist)) {
    console.error(`${coreDist} is missing; run npm run build first.`);
    process.exit(1);
  }
  // The React plugin is the reference site's dependency.
  const playground = createRequire(join(ROOT, 'apps/playground/package.json'));
  const { default: react } = await import(pathToFileURL(playground.resolve('@vitejs/plugin-react')).href);
  const outDir = mkdtempSync(join(tmpdir(), 'gds-adaptive-'));
  const config = {
    configFile: false,
    root: join(ROOT, 'scripts/fixtures/adaptive-layout'),
    base: '/',
    logLevel: 'warn',
    resolve: { dedupe: ['react', 'react-dom', '@mantine/core', '@mantine/hooks'] },
    plugins: [react()],
    build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 2000 },
    preview: { port, strictPort: true, host: '127.0.0.1' },
  };
  await build(config);
  const server = await preview(config);
  return {
    url: `http://127.0.0.1:${port}/`,
    async close() {
      await new Promise((closed) => server.httpServer.close(closed));
      rmSync(outDir, { recursive: true, force: true });
    },
  };
}
