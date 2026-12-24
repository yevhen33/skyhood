import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement
} from 'react';
import { createPortal } from 'react-dom';
import { Button, IconButton } from '@skyhood/ui';
import type { Place } from '../../api/types';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { formatTime } from '../../lib/format';
import { rainHourLabel } from '../../lib/rainHours';
import type { RainMapResponse } from '../../lib/rainMapSchema';
import { RAIN_STEPS } from '../../lib/rainScale';
import { Icon } from '../Icon/Icon';
import { MapCanvas } from './MapCanvas';
import { MapSources } from './MapSources';

/** How long an hour stays while playing. */
const FRAME_MS = 700;
const MARKS = 4;

interface RainMapScreenProps {
  place: Place;
  rain: RainMapResponse;
  /** The same hours in the local time of the place. */
  localHours: string[];
  today: string;
  initialIndex: number;
  onClose: () => void;
}

/** The map on the whole screen, with a slider for the hour. */
export function RainMapScreen({
  onClose,
  initialIndex,
  place,
  today,
  ...props
}: RainMapScreenProps): ReactElement {
  const t = useT();
  const text = usePageT().rainMapScreen;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Kept while the map is open: a new list would move the hours under the finger.
  const [{ rain, localHours }] = useState(props);
  const [index, setIndex] = useState(initialIndex);
  const [shown, setShown] = useState<number>();
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const last = localHours.length - 1;

  // Browsers may close it without asking, for example on a second Escape.
  const handleClose = useEffectEvent(onClose);
  // Not in useEffect: closed after it has left the page, a dialog doesn't give the focus back.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // The event comes later than the closing: in development, where effects run twice, the dialog is
    // open again by then.
    const onClosed = () => {
      if (!dialog.open) handleClose();
    };
    dialog.addEventListener('close', onClosed);
    dialog.showModal();
    // Not the first button: opened by touch, it would show a focus outline.
    titleRef.current?.focus();
    return () => {
      dialog.removeEventListener('close', onClosed);
      dialog.close();
    };
  }, []);

  useEffect(() => {
    // The next hour waits until this one is on the map.
    if (!isPlaying || shown !== index) return;
    const timer = setTimeout(() => {
      if (index < last) setIndex(index + 1);
      if (index + 1 >= last) setIsPlaying(false);
    }, FRAME_MS);
    return () => clearTimeout(timer);
  }, [isPlaying, shown, index, last]);

  const label = (hour: number) =>
    hour === 0 ? text.now : rainHourLabel(localHours[hour] ?? '', today, t);
  const marks = Array.from({ length: MARKS }, (_, mark) => Math.round((mark * last) / (MARKS - 1)));

  const togglePlaying = () => {
    if (!isPlaying && index === last) setIndex(0);
    setIsPlaying(!isPlaying);
  };

  // Next to the app, so it doesn't inherit the styles of the card it was opened from.
  return createPortal(
    <dialog
      ref={dialogRef}
      aria-label={`${t.rainMap.title}: ${place.name}`}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-card p-0 font-sans text-text">
      <div className="flex size-full flex-col">
        <div className="relative flex-1 overflow-hidden">
          <MapCanvas
            place={place}
            rain={rain}
            index={index}
            label={text.label(place.name)}
            isInteractive
            attempt={attempt}
            onShown={hour => {
              setShown(hour);
              setHasFailed(false);
            }}
            onError={() => {
              setHasFailed(true);
              setIsPlaying(false);
            }}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4">
            <h2
              ref={titleRef}
              tabIndex={-1}
              className="rounded-lg border border-border bg-card px-4 py-2 font-sans font-medium outline-none">
              {place.name}
            </h2>
            <span className="pointer-events-auto rounded-full border border-border bg-card">
              <IconButton label={text.close} onClick={onClose}>
                <Icon name="close" />
              </IconButton>
            </span>
          </div>
        </div>
        <div className="grid gap-2 border-t border-border px-4 pt-4 pb-[calc(--spacing(6)+env(safe-area-inset-bottom))] md:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="text-lg font-medium">{label(index)}</p>
            <p role="status" className="text-sm text-text-muted">
              {shown === index || hasFailed ? text.notRadar : t.common.loading}
            </p>
          </div>
          <div className="flex items-start gap-4">
            <span className="rounded-full bg-primary text-on-primary">
              <IconButton label={isPlaying ? text.pause : text.play} onClick={togglePlaying}>
                <Icon name={isPlaying ? 'pause' : 'play'} />
              </IconButton>
            </span>
            <div className="min-w-0 flex-1">
              <input
                type="range"
                aria-label={text.hour}
                aria-valuetext={label(index)}
                min={0}
                max={last}
                value={index}
                onChange={event => {
                  setIsPlaying(false);
                  setIndex(event.target.valueAsNumber);
                }}
                className="block min-h-11 w-full cursor-pointer accent-accent"
              />
              <div aria-hidden="true" className="flex justify-between text-xs text-text-muted">
                {marks.map(mark => (
                  <span key={mark}>
                    {mark === 0 ? text.now : formatTime(localHours[mark] ?? '')}
                  </span>
                ))}
              </div>
            </div>
          </div>
          {hasFailed && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-x-4">
              <p className="text-sm">{text.failed}</p>
              <Button variant="text" onClick={() => setAttempt(attempt + 1)}>
                {t.common.tryAgain}
              </Button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <p className="flex items-center gap-2 text-xs text-text-muted">
              {text.light}
              <span aria-hidden="true" className="flex overflow-hidden rounded-xs">
                {RAIN_STEPS.map(({ from, color, alpha }) => (
                  <span
                    key={from}
                    style={{
                      width: 16,
                      height: 8,
                      backgroundColor: `rgb(${color.join(' ')} / ${alpha / 255})`
                    }}
                  />
                ))}
              </span>
              {text.heavy}
            </p>
            <MapSources />
          </div>
        </div>
      </div>
    </dialog>,
    document.body
  );
}
