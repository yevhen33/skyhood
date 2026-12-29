// Checks gzip sizes of the production build against budgets.
// Run after `vite build` (needs dist/.vite/manifest.json). Prints a table, appends it to the
// GitHub job summary when available, and exits 1 if any budget is exceeded.
import { appendFileSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const KB = 1024;
const BUDGETS = {
  // Everything the browser downloads before the Home page can render.
  initialJs: 125 * KB,
  // src/firstLoad.ts: the script that starts the first requests. It must arrive long before the app.
  firstLoad: 2 * KB,
  // Tailwind utilities for every page and the shared components; 8 kB until the phone sheet (#155).
  initialCss: 9 * KB,
  // react-hook-form + resolvers, loaded only by the form pages.
  forms: 20 * KB
};

const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
const gzipSize = file => gzipSync(readFileSync(`dist/${file}`), { level: 9 }).length;

/** The entry chunk and every chunk it imports statically (not lazy routes). */
function initialChunks() {
  const entryKey = Object.keys(manifest).find(key => key === 'index.html');
  if (!entryKey) throw new Error('No entry chunk in dist/.vite/manifest.json');
  const seen = new Set();
  const visit = key => {
    if (seen.has(key)) return;
    seen.add(key);
    for (const child of manifest[key].imports ?? []) visit(child);
  };
  visit(entryKey);
  return [...seen].map(key => manifest[key]);
}

const initial = initialChunks();
const initialJsFiles = initial.map(chunk => chunk.file);
const initialCssFiles = [...new Set(initial.flatMap(chunk => chunk.css ?? []))];
const firstLoadFile = manifest['src/firstLoad.ts'].file;
const formsChunk = Object.values(manifest).find(chunk => chunk.name === 'forms');

const sum = files => files.reduce((total, file) => total + gzipSize(file), 0);
const rows = [
  {
    name: 'Initial JS',
    size: sum(initialJsFiles),
    budget: BUDGETS.initialJs,
    detail: initialJsFiles.length + ' files'
  },
  {
    name: 'First requests',
    size: gzipSize(firstLoadFile),
    budget: BUDGETS.firstLoad,
    detail: firstLoadFile
  },
  {
    name: 'Initial CSS',
    size: sum(initialCssFiles),
    budget: BUDGETS.initialCss,
    detail: initialCssFiles.length + ' files'
  },
  formsChunk
    ? {
        name: 'Forms chunk',
        size: gzipSize(formsChunk.file),
        budget: BUDGETS.forms,
        detail: formsChunk.file
      }
    : {
        name: 'Forms chunk',
        size: Infinity,
        budget: BUDGETS.forms,
        detail: 'missing: check codeSplitting groups'
      }
];

const format = bytes => (Number.isFinite(bytes) ? `${(bytes / KB).toFixed(1)} kB` : 'n/a');
const table = [
  '| Bundle | Size (gzip) | Budget | Status | Detail |',
  '| --- | ---: | ---: | :---: | --- |',
  ...rows.map(
    row =>
      `| ${row.name} | ${format(row.size)} | ${format(row.budget)} | ${row.size <= row.budget ? '✅' : '❌'} | ${row.detail} |`
  )
].join('\n');

console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Bundle size\n\n${table}\n`);
}

const over = rows.filter(row => row.size > row.budget);
if (over.length > 0) {
  console.error(`\nOver budget: ${over.map(row => row.name).join(', ')}`);
  process.exit(1);
}
