// A server component gets a reference instead of the value of a constant from a "use client" module:
// its classes are silently missing from the page.
const modules = import.meta.glob<string>('./*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true
});

it('keeps class names out of client modules', () => {
  const clientModules = Object.entries(modules).filter(([, code]) =>
    code.startsWith("'use client'")
  );
  expect(clientModules.length).toBeGreaterThan(0);
  const constants = clientModules.flatMap(([path, code]) =>
    [...code.matchAll(/^export const ([A-Z][A-Z\d_]*)\b/gm)].map(match => `${path}: ${match[1]}`)
  );
  expect(constants).toEqual([]);
});
