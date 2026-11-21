import { readFileSync } from 'node:fs';

// Follow Bun's static imports so hashed shared chunks stay in the budget.
const metafile = JSON.parse(readFileSync('dist/metafile.json', 'utf8'));
const entryToFile = new Map();
for (const [file, info] of Object.entries(metafile.outputs)) {
  if (info.entryPoint && file.endsWith('.js')) {
    entryToFile.set(info.entryPoint, file);
  }
}

function staticFiles(entry, files = new Set()) {
  const file = entryToFile.get(entry);
  if (!file) throw new Error(`Missing bundle metafile entry: ${entry}`);
  return collectStatic(file, files);
}

function collectStatic(file, files = new Set()) {
  const chunk = metafile.outputs[file];
  if (!chunk) throw new Error(`Missing bundle metafile output: ${file}`);
  if (files.has(file)) return files;
  files.add(file);
  for (const dep of chunk.imports ?? []) {
    if (dep.kind === 'import-statement' && dep.path.endsWith('.js')) {
      collectStatic(dep.path, files);
    }
  }
  return files;
}

const startup = staticFiles('index.html');
const editor = staticFiles('src/components/editor/index.tsx');
const codeMirror = [
  ...staticFiles('src/components/code/codemirror-editor.tsx'),
].filter((file) => !editor.has(file));
if (codeMirror.length === 0) throw new Error('No lazy CodeMirror chunks found');

export default [
  {
    name: 'Startup JS',
    path: [...startup].map((file) => `dist/${file}`),
    gzip: true,
    limit: '419 KB',
  },
  {
    name: 'Lazy CodeMirror',
    path: codeMirror.map((file) => `dist/${file}`),
    gzip: true,
    limit: '140 KB',
  },
];
