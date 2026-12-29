import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Vercel's free plan refuses a deployment with more. Every file here is a function, except those that
// start with an underscore and the tests (.vercelignore).
const MAX_FUNCTIONS = 12;

it('stays within the number of functions that Vercel deploys for free', () => {
  const functions = readdirSync(import.meta.dirname).filter(
    name => name.endsWith('.ts') && !name.endsWith('.test.ts') && !name.startsWith('_')
  );
  expect(functions).toContain('contact.ts');
  expect(functions.length).toBeLessThanOrEqual(MAX_FUNCTIONS);
});

/** Every relative import in what the functions load, types included: Vercel compiles them all. */
function relativeImports(file: string, seen: Set<string>): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  const found = [...readFileSync(file, 'utf8').matchAll(/(?:from |import\()'(\.[^']+)'/g)];
  return found.flatMap(([, address = '']) => {
    const source = path.resolve(path.dirname(file), address.replace(/\.js$/, '.ts'));
    const isRight = address.endsWith('.js') && existsSync(source);
    return isRight ? relativeImports(source, seen) : [`${path.basename(file)}: ${address}`];
  });
}

it('has the .js extension in every import: Vercel runs the functions as ESM without bundling', () => {
  const seen = new Set<string>();
  const wrong = readdirSync(import.meta.dirname)
    .filter(name => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .flatMap(name => relativeImports(path.join(import.meta.dirname, name), seen));
  expect(wrong).toEqual([]);
});
