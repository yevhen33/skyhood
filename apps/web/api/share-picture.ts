// Vercel Function: the picture under a shared link to a city, with the city's name on it.
// The name is looked up by id, never taken from the link: otherwise anyone could put any text on
// a picture with our logo.
import { readFile } from 'node:fs/promises';
import opentype, { type Font } from 'opentype.js';
import sharp from 'sharp';
import { cityPicturePath, linkLanguage, sharePicturePath } from '../src/config/sharedLinks.js';
import { isPlaceId, lookUpPlace, UnknownPlaceError } from '../src/lib/geocodedPlace.js';

// Next to the function thanks to `includeFiles` in vercel.json.
const FILES = `${import.meta.dirname}/../share-picture`;

/** Where the name goes on the template: the left end of its last line and the room it has. */
const NAME = { left: 84, baseline: 466, width: 544 };
const LARGEST_LINE = 124;
/** A name that needs smaller letters than this on one line gets several lines. */
const SMALLEST_LINE = 76;
const WRAPPED_SIZES = [76, 64, 54, 46, 38, 30];
const LINE_HEIGHT = 1.1;
const MAX_LINES = 3;

const DAY = 86400;

let fontPromise: Promise<Font> | undefined;

function loadFont(): Promise<Font> {
  fontPromise ??= readFile(`${FILES}/onest-semibold.ttf`)
    .then(file => opentype.parse(new Uint8Array(file).buffer))
    .catch((error: unknown) => {
      // The next request reads it again.
      fontPromise = undefined;
      throw error;
    });
  return fontPromise;
}

/**
 * The name in letters of our font: Latin and Cyrillic. Rare ones lose their marks ("Ḩ" → "H").
 * Undefined for other scripts.
 */
function drawableName(font: Font, name: string): string | undefined {
  const has = (letter: string) => font.charToGlyphIndex(letter) > 0;
  const letters = [...name.normalize('NFC')].map(letter =>
    has(letter) ? letter : letter.normalize('NFD').replace(/\p{M}/gu, '')
  );
  return letters.every(letter => [...letter].every(has)) ? letters.join('') : undefined;
}

/** Breaks after spaces and hyphens. */
function wrap(name: string, fits: (line: string) => boolean): string[] {
  const lines = [''];
  for (const word of name.split(/(?<=[\s-])/)) {
    const line = `${lines.at(-1) ?? ''}${word}`;
    if (line === word || fits(line.trimEnd())) lines[lines.length - 1] = line;
    else lines.push(word);
  }
  return lines.map(line => line.trimEnd());
}

function layOut(font: Font, name: string): { size: number; lines: string[] } {
  const oneLine = Math.min(
    LARGEST_LINE,
    Math.floor((LARGEST_LINE * NAME.width) / font.getAdvanceWidth(name, LARGEST_LINE))
  );
  if (oneLine >= SMALLEST_LINE) return { size: oneLine, lines: [name] };
  for (const size of WRAPPED_SIZES) {
    const fits = (line: string) => font.getAdvanceWidth(line, size) <= NAME.width;
    const lines = wrap(name, fits);
    if (lines.length <= MAX_LINES && lines.every(fits)) return { size, lines };
  }
  return { size: oneLine, lines: [name] };
}

/** The name as outlines: a server has no fonts of its own, and would silently take another one. */
function nameSvg(font: Font, name: string): string {
  const { size, lines } = layOut(font, name);
  const outlines = lines.map((line, index) => {
    const baseline = NAME.baseline - (lines.length - 1 - index) * size * LINE_HEIGHT;
    return font.getPath(line, NAME.left, baseline, size).toPathData(1);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><path fill="#fff" d="${outlines.join('')}"/></svg>`;
}

function redirect(location: URL, cacheSeconds: number): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location.href,
      'Cache-Control': `public, max-age=0, s-maxage=${cacheSeconds}`
    }
  });
}

function withoutCity(request: URL, cacheSeconds: number): Response {
  const path = sharePicturePath(linkLanguage(request.searchParams));
  return redirect(new URL(path, request), cacheSeconds);
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') ?? '';
  if (!isPlaceId(id)) return withoutCity(url, DAY);
  const language = linkLanguage(url.searchParams);
  // One address per picture: with anything added to it, the CDN would have it drawn again.
  const path = cityPicturePath(id, language);
  if (url.pathname + url.search !== path) return redirect(new URL(path, url), DAY);

  try {
    const [place, font] = await Promise.all([lookUpPlace(id, language), loadFont()]);
    const name = drawableName(font, place.name);
    if (!name) return withoutCity(url, DAY);
    const picture = await sharp(`${FILES}/city.${language}.png`)
      .composite([{ input: Buffer.from(nameSvg(font, name)) }])
      .jpeg({ quality: 86, mozjpeg: true })
      .toBuffer();
    return new Response(new Uint8Array(picture), {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': `public, max-age=${DAY}, s-maxage=${30 * DAY}`
      }
    });
  } catch (error) {
    if (error instanceof UnknownPlaceError) return withoutCity(url, DAY);
    console.error('Share picture failed', id, error);
    return withoutCity(url, 60);
  }
}
