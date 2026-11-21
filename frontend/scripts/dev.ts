import tailwind from 'bun-plugin-tailwind';
import { rmSync, watch } from 'node:fs';
import path from 'node:path';
import {
  dedupePackages,
  prerenderStaticIcons,
  wailsTypedEvents,
} from './plugins.ts';

function parseArgs(argv: string[]) {
  let port = 5173;
  let mode = 'development';
  let preview = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--port' && argv[i + 1]) {
      port = Number(argv[++i]);
    } else if (arg?.startsWith('--port=')) {
      port = Number(arg.slice('--port='.length));
    } else if (arg === '--mode' && argv[i + 1]) {
      mode = argv[++i]!;
    } else if (arg?.startsWith('--mode=')) {
      mode = arg.slice('--mode='.length);
    } else if (arg === '--preview') {
      preview = true;
    }
  }

  return { port, mode, preview };
}

const { port, mode, preview } = parseArgs(process.argv.slice(2));
const rootDir = path.resolve(import.meta.dirname, '..');
const serveDir = preview
  ? path.join(rootDir, 'dist')
  : path.join(rootDir, '.bun-dev-dist');

async function buildDevBundle() {
  const result = await Bun.build({
    entrypoints: [path.join(rootDir, 'index.html')],
    outdir: serveDir,
    publicPath: '/',
    naming: {
      chunk: 'chunk-[name].[hash].[ext]',
      asset: '[name]-[hash].[ext]',
    },
    splitting: true,
    minify: false,
    sourcemap: 'inline',
    reactCompiler: true,
    define: {
      'import.meta.env.DEV': mode === 'e2e' ? 'false' : 'true',
      'process.env.NODE_ENV': '"development"',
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
    return false;
  }
  return true;
}

if (!preview) {
  rmSync(serveDir, { recursive: true, force: true });
  if (!(await buildDevBundle())) {
    process.exit(1);
  }

  if (mode !== 'e2e') {
    let timer: ReturnType<typeof setTimeout> | undefined;
    watch(path.join(rootDir, 'src'), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void buildDevBundle();
      }, 100);
    });
  }
}

const indexFile = Bun.file(path.join(serveDir, 'index.html'));
const server = Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(req) {
    const url = new URL(req.url);
    const relPath = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    if (relPath) {
      const candidate = Bun.file(path.join(serveDir, relPath));
      if (await candidate.exists()) {
        return new Response(candidate);
      }
    }
    return new Response(indexFile, {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  },
});

console.log(
  `${preview ? 'Preview' : `Dev (${mode})`} server listening on ${server.url}`
);
