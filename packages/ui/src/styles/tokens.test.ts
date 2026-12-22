import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const css = readFileSync(resolve(import.meta.dirname, 'tokens.css'), 'utf8');
const pairs = new Map(
  [...css.matchAll(/--sky-([\w-]+): light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/g)].map(
    ([, name, light, dark]) => [name, { light, dark }]
  )
);

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(start => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

function color(name: string, theme: 'light' | 'dark'): string {
  const value = pairs.get(name)?.[theme];
  if (!value) throw new Error(`No color token "${name}"`);
  return value;
}

const TEXT = ['text', 'text-secondary', 'text-muted', 'accent', 'good', 'warning', 'danger'];
const SURFACES = ['bg', 'card', 'sunken'];

describe.each(['light', 'dark'] as const)('%s theme', theme => {
  it.each(TEXT.flatMap(text => SURFACES.map(surface => [text, surface] as const)))(
    '%s is readable on %s',
    (text, surface) => {
      expect(contrast(color(text, theme), color(surface, theme))).toBeGreaterThanOrEqual(4.5);
    }
  );

  it('has readable text on primary and accent-soft', () => {
    expect(contrast(color('on-primary', theme), color('primary', theme))).toBeGreaterThan(4.5);
    expect(contrast(color('accent', theme), color('accent-soft', theme))).toBeGreaterThan(4.5);
    // The danger button.
    expect(contrast(color('on-primary', theme), color('danger', theme))).toBeGreaterThan(4.5);
  });
});
