import react from '@vitejs/plugin-react';
import reactCompiler from 'babel-plugin-react-compiler';
import { defineConfig, loadEnv, minify, type PluginOption } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
import tailwindcss from '@tailwindcss/vite';
import { visualizer } from 'rollup-plugin-visualizer';
import wailsTypedEvents from '@wailsio/runtime/plugins/vite';
import path from 'node:path';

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

  let themeTarget: string | string[] | undefined;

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
      {
        // Both consumers need SVG strings. Render them once at build time.
        name: 'prerender-static-icons',
        apply: 'build',
        load: {
          filter: { id: /\/src\/icons\/static-markup\.tsx$/ },
          async handler() {
            const { noteIconMarkup, folderIconMarkup, treeIconSprite } =
              await import('./src/icons/static-markup.tsx');
            return [
              `export const noteIconMarkup = ${JSON.stringify(noteIconMarkup)};`,
              `export const folderIconMarkup = ${JSON.stringify(folderIconMarkup)};`,
              `export const treeIconSprite = ${JSON.stringify(treeIconSprite)};`,
            ].join('\n');
          },
        },
      },
      {
        name: 'minify-theme-bootstrap',
        apply: 'build',
        configResolved(config) {
          themeTarget = config.build.target || undefined;
        },
        async writeBundle(options) {
          // Public files bypass Vite's minifier. Keep the theme bootstrap a
          // blocking classic script so it still runs before the first paint.
          const file = path.resolve(options.dir!, 'theme-init.js');
          const result = await minify(
            'theme-init.js',
            await readFile(file, 'utf8'),
            {
              compress: themeTarget ? { target: themeTarget } : true,
              mangle: true,
            }
          );
          if (result.errors.length)
            throw new Error('Theme bootstrap minification failed');
          await writeFile(file, result.code);
        },
      },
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
