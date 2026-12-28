import { readdirSync } from 'node:fs';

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
