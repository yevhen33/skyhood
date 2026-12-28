/**
 * Preparing a photo before it is sent over the chat's data channel (#321, part of #76). The image is
 * re-encoded through a canvas, which drops every piece of metadata — including any location (GPS)
 * the camera wrote — and downscales it to keep the transfer small. Nothing is uploaded: the result
 * goes browser to browser and is never stored.
 */

/** The re-encoded photo must be no larger than this. */
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
/** Types a user may pick. Everything is re-encoded to JPEG regardless. */
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const MAX_DIMENSION = 1600;
const OUTPUT_MIME = 'image/jpeg';
const QUALITY = 0.85;

/** Why a photo could not be sent. */
export type PhotoError = 'type' | 'too_big' | 'failed';

export class PhotoRejected extends Error {
  readonly reason: PhotoError;
  constructor(reason: PhotoError) {
    super(reason);
    this.name = 'PhotoRejected';
    this.reason = reason;
  }
}

export function isAllowedPhoto(type: string): boolean {
  return ALLOWED_PHOTO_TYPES.includes(type);
}

/** Re-encodes a picture to a metadata-free, downscaled JPEG. Needs a browser (canvas). */
async function reencode(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new PhotoRejected('failed');
    context.drawImage(bitmap, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        blob => (blob ? resolve(blob) : reject(new PhotoRejected('failed'))),
        OUTPUT_MIME,
        QUALITY
      );
    });
  } finally {
    bitmap.close();
  }
}

/**
 * Validates and sanitises a chosen file, ready to send. Throws a PhotoRejected with the reason when
 * the type isn't allowed, re-encoding fails, or the result is still too large.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  if (!isAllowedPhoto(file.type)) throw new PhotoRejected('type');
  let photo: Blob;
  try {
    photo = await reencode(file);
  } catch (error) {
    throw error instanceof PhotoRejected ? error : new PhotoRejected('failed');
  }
  if (photo.size > MAX_PHOTO_BYTES) throw new PhotoRejected('too_big');
  return photo;
}
