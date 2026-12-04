import react from '@vitejs/plugin-react';
import reactCompiler from 'babel-plugin-react-compiler';
import { defineConfig, loadEnv, type PluginOption } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { visualizer } from 'rollup-plugin-visualizer';
import wailsTypedEvents from '@wailsio/runtime/plugins/vite';
import path from 'node:path';
import { createBuildPlugins } from './vite-build-plugins.ts';

const ReactCompilerConfig = {
  target: '19',
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const SHOULD_ANALYZE = env.VITE_ANALYZE === 'true';
  const visualizerPlugin = SHOULD_ANALYZE
    ? [
        visualizer({
          open: true,
          filename: 'dist/bundle-analysis.html',
          gzipSize: true,
          brotliSize: true,
          template: 'treemap',
        }) as PluginOption,
      ]
    : [];

  return {
    experimental: {
      // Reduce module requests across parallel browser pages only during E2E.
      bundledDev: mode === 'e2e',
    },
    server: {
      host: '127.0.0.1',
      // E2E does not edit source. Avoid refresh wrappers running before the
      // preamble in shared bundled chunks; keep HMR for ordinary development.
      ...(mode === 'e2e' ? { hmr: false } : {}),
    },
    optimizeDeps: {
      // The React Compiler injects this import after Vite's initial scan.
      include: ['react/compiler-runtime'],
    },
    resolve: {
      tsconfigPaths: true,
      // Ensure all wrappers/plugins share one CodeMirror module instance.
      dedupe: [
        '@codemirror/state',
        '@codemirror/view',
        '@codemirror/language',
        '@codemirror/autocomplete',
        '@lezer/common',
      ],
    },
    plugins: [
      ...createBuildPlugins(),
      react({
        babel: {
          plugins: [[reactCompiler, ReactCompilerConfig]],
        },
      }),
      // Injects the generated eventcreate glue into the runtime so event data
      // arrives as the typed model classes declared in bindings/.../eventdata.d.ts.
      wailsTypedEvents(path.resolve(import.meta.dirname, './bindings')),
      ...visualizerPlugin,
      tailwindcss(),
    ],
    build: {
      manifest: true,
      rolldownOptions: {
        output: {
          topLevelVar: false,
          // This will help identify entry chunks vs lazy-loaded chunks
          entryFileNames: 'entry-[name].[hash].js',
          chunkFileNames: 'chunk-[name].[hash].js',
        },
      },
    },
  };
});
