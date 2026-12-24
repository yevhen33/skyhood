import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Button, Dialog } from '@skyhood/ui';
import type { Place } from '../../api/types';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { formatDayMonth, formatTemperature } from '../../lib/format';
import { reportError } from '../../lib/monitoring';
import { USUAL_YEARS, type UsualComparison } from '../../lib/usual';
import { drawPicture, PICTURE, toFile } from './drawPicture';
import { UsualScale } from './UsualScale';

function canShareFile(file: File): boolean {
  // Older browsers have neither, whatever the types say.
  return 'canShare' in navigator && navigator.canShare({ files: [file] });
}

function saveFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // Safari reads the address after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

interface SharePictureProps {
  heading: string;
  difference: string;
  caption: string;
  sky: string;
}

function SharePicture({ heading, difference, caption, sky }: SharePictureProps): ReactElement {
  const text = usePageT().usualDay;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [file, setFile] = useState<File>();
  const [hasFailed, setHasFailed] = useState(false);

  // The file is ready before the click: Safari opens the share sheet only right after one.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let isOutdated = false;
    drawPicture(canvas, sky, { heading, difference, caption })
      .then(() => toFile(canvas))
      .then(ready => {
        if (isOutdated) return;
        setFile(ready);
        setHasFailed(false);
      })
      .catch((error: unknown) => {
        if (isOutdated) return;
        reportError('Failed to draw the picture to share', error);
        setHasFailed(true);
      });
    return () => {
      isOutdated = true;
    };
  }, [heading, difference, caption, sky]);

  const isShared = file !== undefined && canShareFile(file);
  const share = async (ready: File) => {
    try {
      await navigator.share({ files: [ready] });
    } catch (error) {
      // Closed by the person, or already open after a double click.
      if (
        error instanceof DOMException &&
        (error.name === 'AbortError' || error.name === 'InvalidStateError')
      ) {
        return;
      }
      saveFile(ready);
    }
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${text.pictureLabel}: ${heading}. ${difference}. ${caption}`}
        width={PICTURE.width}
        height={PICTURE.height}
        className="w-full rounded-md bg-navy on-sky"
      />
      <p role="status" className="text-sm text-danger empty:sr-only">
        {hasFailed && text.failed}
      </p>
      <Button
        disabled={!file || hasFailed}
        onClick={() => {
          if (!file) return;
          if (isShared) void share(file);
          else saveFile(file);
        }}>
        {file && !isShared ? text.save : text.share}
      </Button>
    </>
  );
}

interface UsualDialogProps {
  open: boolean;
  onClose: () => void;
  comparison: UsualComparison;
  place: Pick<Place, 'id' | 'name'>;
  /** Local day of the place, YYYY-MM-DD. */
  date: string;
  /** Address of the picture of the sky. */
  sky: string;
}

/** How unusual the day is, with a picture to share. */
export default function UsualDialog({
  open,
  onClose,
  comparison,
  place,
  date,
  sky
}: UsualDialogProps): ReactElement {
  const t = useT();
  const text = usePageT().usualDay;
  const day = formatDayMonth(date, t);
  const difference = t.usual.difference(comparison.difference);
  return (
    <Dialog open={open} onClose={onClose} title={difference} closeLabel={t.common.done}>
      <UsualScale comparison={comparison} />
      <p className="text-sm text-text-secondary">
        {text.about(USUAL_YEARS.first, USUAL_YEARS.last)}
      </p>
      <SharePicture
        // A place without an id is where the person is right now: the picture doesn't name it.
        heading={place.id === undefined ? day : `${place.name}, ${day}`}
        difference={difference}
        caption={text.caption(
          formatTemperature(comparison.today),
          formatTemperature(comparison.mean)
        )}
        sky={sky}
      />
    </Dialog>
  );
}
