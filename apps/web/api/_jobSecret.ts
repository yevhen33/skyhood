// For the functions that only the database's scheduled jobs may call. Not a function itself: Vercel skips
// files that start with an underscore.
import { createHash, timingSafeEqual } from 'node:crypto';

export function hasJobSecret(request: Request, secret: string): boolean {
  const hash = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(
    hash(request.headers.get('Authorization') ?? ''),
    hash(`Bearer ${secret}`)
  );
}
