import { WORDMARK } from '@skyhood/ui';

export const PICTURE = { width: 1200, height: 630 };
const LEFT = 72;
const MAX_TEXT_WIDTH = PICTURE.width - 2 * LEFT;
const FONT = "'Onest Variable', system-ui, sans-serif";

export interface PictureText {
  /** The city and the date. */
  heading: string;
  /** "5° warmer than usual": the main thing on the picture. */
  difference: string;
  caption: string;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

/** Fills the picture and keeps the proportions, like `object-fit: cover`. */
function drawCover(context: CanvasRenderingContext2D, image: HTMLImageElement): void {
  const scale = Math.max(PICTURE.width / image.width, PICTURE.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(
    image,
    (PICTURE.width - width) / 2,
    (PICTURE.height - height) / 2,
    width,
    height
  );
}

function drawWordmark(context: CanvasRenderingContext2D, color: (token: string) => string): void {
  const disc = ({ cx, cy, r }: { cx: number; cy: number; r: number }) => {
    context.beginPath();
    context.arc(cx, cy, r, 0, 2 * Math.PI);
    context.fill();
  };
  context.save();
  context.translate(LEFT, 48);
  context.scale(1.9, 1.9);
  context.fillStyle = color('--sky-text');
  context.fill(new Path2D(WORDMARK.letters));
  context.fillStyle = color('--sky-sun');
  disc(WORDMARK.sun);
  context.fillStyle = color('--sky-moon-disc');
  disc(WORDMARK.moonDisc);
  context.fillStyle = color('--sky-moon');
  context.fill(new Path2D(WORDMARK.moon));
  context.restore();
}

/** One line, in smaller letters if it doesn't fit. */
function drawLine(
  context: CanvasRenderingContext2D,
  text: string,
  { size, weight, baseline }: { size: number; weight: number; baseline: number }
): void {
  context.font = `${weight} ${size}px ${FONT}`;
  const { width } = context.measureText(text);
  if (width > MAX_TEXT_WIDTH) {
    context.font = `${weight} ${Math.floor((size * MAX_TEXT_WIDTH) / width)}px ${FONT}`;
  }
  context.fillText(text, LEFT, baseline);
}

/**
 * Draws the picture in the browser: neither the city nor the weather goes to a server for it.
 * The colors come from the canvas, which has the tokens for a picture of the sky (`on-sky`).
 */
export async function drawPicture(
  canvas: HTMLCanvasElement,
  skyUrl: string,
  text: PictureText
): Promise<void> {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  const letters = Object.values(text).join('');
  const [sky] = await Promise.all([
    // Offline a phone may not have this one: the picture is fine on plain navy.
    loadImage(skyUrl).catch(() => null),
    // Only the letters on the page are loaded so far; the canvas doesn't ask for the rest.
    document.fonts.load(`500 48px ${FONT}`, letters),
    document.fonts.load(`400 48px ${FONT}`, letters)
  ]);

  const styles = getComputedStyle(canvas);
  const color = (token: string) => styles.getPropertyValue(token).trim();
  context.fillStyle = color('--sky-navy');
  context.fillRect(0, 0, PICTURE.width, PICTURE.height);
  if (sky) drawCover(context, sky);
  context.save();
  const shade = context.createLinearGradient(0, 0, PICTURE.width, 0);
  shade.addColorStop(0, color('--sky-navy'));
  shade.addColorStop(1, 'transparent');
  context.fillStyle = shade;
  context.globalAlpha = 0.8;
  context.fillRect(0, 0, PICTURE.width, PICTURE.height);
  context.restore();

  drawWordmark(context, color);
  context.fillStyle = color('--sky-text');
  drawLine(context, text.heading, { size: 48, weight: 500, baseline: 250 });
  drawLine(context, text.difference, { size: 116, weight: 500, baseline: 400 });
  drawLine(context, text.caption, { size: 36, weight: 400, baseline: 500 });
}

export function toFile(canvas: HTMLCanvasElement): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (blob) resolve(new File([blob], 'skyhood.jpg', { type: blob.type }));
        else reject(new Error('Could not make a file of the picture'));
      },
      'image/jpeg',
      0.9
    );
  });
}
