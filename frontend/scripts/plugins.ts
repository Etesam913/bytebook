import type { BunPlugin } from 'bun';
import path from 'node:path';

// Injects the generated eventcreate glue into @wailsio/runtime so event data
// arrives as the typed model classes declared in bindings/.../eventdata.d.ts.
export function wailsTypedEvents(bindingsRoot: string): BunPlugin {
  return {
    name: 'wails-typed-events',
    setup(build) {
      const bindingsPath = path.resolve(
        bindingsRoot,
        'github.com/wailsapp/wails/v3/internal/eventcreate.js'
      );
      const runtimePath = Bun.resolveSync(
        '@wailsio/runtime',
        path.resolve(import.meta.dirname, '..')
      );
      const eventsPath = path.resolve(path.dirname(runtimePath), 'events.js');

      build.onResolve({ filter: /^\.\/events\.js$/ }, (args) => {
        if (args.importer === runtimePath) {
          return {
            path: 'wailsio-runtime-events-typed',
            namespace: 'wails-typed-events',
          };
        }
        return undefined;
      });

      build.onLoad({ filter: /.*/, namespace: 'wails-typed-events' }, () => ({
        contents: `import ${JSON.stringify(bindingsPath)};\nexport * from ${JSON.stringify(eventsPath)};`,
        loader: 'js',
      }));
    },
  };
}

// Both consumers need SVG strings. Render them once at build time.
export function prerenderStaticIcons(): BunPlugin {
  return {
    name: 'prerender-static-icons',
    setup(build) {
      const targetPath = path.resolve(
        import.meta.dirname,
        '../src/icons/static-markup.tsx'
      );
      build.onLoad(
        { filter: /\/src\/icons\/static-markup\.tsx$/ },
        async (args) => {
          if (path.resolve(args.path) !== targetPath) return undefined;
          const { noteIconMarkup, folderIconMarkup, treeIconSprite } =
            (await import(targetPath)) as {
              noteIconMarkup: string;
              folderIconMarkup: string;
              treeIconSprite: string;
            };
          return {
            contents: [
              `export const noteIconMarkup = ${JSON.stringify(noteIconMarkup)};`,
              `export const folderIconMarkup = ${JSON.stringify(folderIconMarkup)};`,
              `export const treeIconSprite = ${JSON.stringify(treeIconSprite)};`,
            ].join('\n'),
            loader: 'js',
          };
        }
      );
    },
  };
}

// Ensure all wrappers/plugins share one CodeMirror module instance.
export function dedupePackages(packages: string[]): BunPlugin {
  const rootDir = path.resolve(import.meta.dirname, '..');
  const escaped = packages.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const filter = new RegExp(`^(${escaped.join('|')})(/.*)?$`);

  return {
    name: 'dedupe-packages',
    setup(build) {
      build.onResolve({ filter }, (args) => {
        const resolved = Bun.resolveSync(args.path, rootDir);
        return { path: resolved };
      });
    },
  };
}
