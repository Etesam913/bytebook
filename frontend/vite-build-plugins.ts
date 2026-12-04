import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { minify, type PluginOption } from 'vite';

export function createBuildPlugins(): PluginOption[] {
  let themeTarget: string | string[] | undefined;

  return [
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
      // Bytebook configures @pierre/trees with `set: 'none'` and supplies its
      // own sprite sheet, so the ~45 kB built-in language icon library is dead.
      name: 'trim-pierre-built-in-icons',
      apply: 'build',
      load: {
        filter: { id: /\/@pierre\/trees\/dist\/builtInIcons\.js$/ },
        async handler() {
          const mod = await import('@pierre/trees');
          const minimalSprite = mod.getBuiltInSpriteSheet('none');
          return [
            `const MINIMAL_SPRITE = ${JSON.stringify(minimalSprite)};`,
            `export function getBuiltInSpriteSheet() { return MINIMAL_SPRITE; }`,
            `export function getBuiltInFileIconName(token) { return \`file-tree-builtin-\${token}\`; }`,
            `export function isColoredBuiltInIconSet() { return false; }`,
            `export function resolveBuiltInFileIconToken() { return undefined; }`,
          ].join('\n');
        },
      },
    },
    {
      // Bytebook is English-only; drop React Aria's 34 other bundled locales
      // while keeping "en-US" so LocalizedStringDictionary falls back cleanly.
      name: 'trim-react-aria-locales',
      apply: 'build',
      load: {
        filter: {
          id: /\/react-aria(?:-components)?\/dist\/private\/(?:[^/]+\/)?intlStrings\.mjs$/,
        },
        async handler(id) {
          const source = await readFile(id, 'utf8');
          const match = source.match(
            /import\s+([\w$]+)\s+from\s+(['"])([^'"]*\/en-US\.mjs)\2/
          );
          if (!match) return null;
          return [
            `import enUS from ${JSON.stringify(match[3])};`,
            `export default { 'en-US': enUS };`,
          ].join('\n');
        },
      },
    },
    {
      // Minify @pierre/trees's shadow-DOM stylesheet string with LightningCSS at build time.
      name: 'minify-pierre-style',
      apply: 'build',
      load: {
        filter: { id: /\/@pierre\/trees\/dist\/style\.js$/ },
        async handler(id) {
          const [{ default: css }, { transform }] = await Promise.all([
            import(id) as Promise<{ default: string }>,
            import('lightningcss'),
          ]);
          const { code } = transform({
            filename: 'pierre-trees.css',
            code: Buffer.from(css),
            minify: true,
          });
          return `export default ${JSON.stringify(Buffer.from(code).toString('utf8'))};`;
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
  ];
}
