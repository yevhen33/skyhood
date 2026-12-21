import { describe, expect, it } from 'vitest';
import { svgDataUrl } from './qr';

describe('svgDataUrl', () => {
  it('encodes the markup and drops the trailing newline', () => {
    expect(svgDataUrl('data:image/svg+xml;utf-8,<svg a="1"> </svg>\n')).toBe(
      'data:image/svg+xml,%3Csvg%20a%3D%221%22%3E%20%3C%2Fsvg%3E'
    );
  });
});
