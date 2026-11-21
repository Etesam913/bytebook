import tailwind from 'bun-plugin-tailwind';
import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  dedupePackages,
  prerenderStaticIcons,
  wailsTypedEvents,
} from './plugins.ts';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');

rmSync(distDir, { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: [path.join(rootDir, 'index.html')],
  outdir: distDir,
  publicPath: '/',
  naming: {
    chunk: 'chunk-[name].[hash].[ext]',
    asset: '[name]-[hash].[ext]',
  },
  splitting: true,
  minify: true,
  metafile: true,
  reactCompiler: true,
  define: {
    'import.meta.env.DEV': 'false',
    'process.env.NODE_ENV': '"production"',
  },
  plugins: [
    tailwind,
    wailsTypedEvents(path.join(rootDir, 'bindings')),
    prerenderStaticIcons(),
    dedupePackages([
      '@codemirror/state',
      '@codemirror/view',
      '@codemirror/language',
      '@codemirror/autocomplete',
      '@lezer/common',
    ]),
  ],
});

if (!result.success) {
  for (const log of result.logs) {
    console.error(log);
  }
  process.exit(1);
}

writeFileSync(
  path.join(distDir, 'metafile.json'),
  JSON.stringify(result.metafile, null, 2)
);
