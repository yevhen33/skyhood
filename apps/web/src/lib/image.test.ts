import { isAllowedPhoto, preparePhoto, PhotoRejected } from './image';

describe('image', () => {
  it('allows image types and rejects others', () => {
    expect(isAllowedPhoto('image/jpeg')).toBe(true);
    expect(isAllowedPhoto('image/png')).toBe(true);
    expect(isAllowedPhoto('application/pdf')).toBe(false);
    expect(isAllowedPhoto('text/plain')).toBe(false);
  });

  it('rejects a non-image file before touching the canvas', async () => {
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await expect(preparePhoto(file)).rejects.toBeInstanceOf(PhotoRejected);
    await expect(preparePhoto(file)).rejects.toMatchObject({ reason: 'type' });
  });
});
