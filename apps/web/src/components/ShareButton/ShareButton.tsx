import { useEffect, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { buttonClassName } from '@skyhood/ui';
import type { Place } from '../../api/types';
import { APP_NAME } from '../../config/pageHead';
import { useT } from '../../i18n';
import { Icon } from '../Icon/Icon';

const MESSAGE_MS = 4000;

interface ShareButtonProps {
  place: Pick<Place, 'id' | 'name'>;
}

type CopyState = 'idle' | 'copied' | 'failed';

/** Opens the system's share sheet, or copies the link where there is none. */
export function ShareButton({ place }: ShareButtonProps): ReactElement {
  const t = useT();
  const [copyState, setCopyState] = useState<CopyState>('idle');

  useEffect(() => {
    if (copyState === 'idle') return;
    const timer = setTimeout(() => setCopyState('idle'), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [copyState]);

  // A place without an id is where the person is right now: neither the link nor the text names it.
  const isCity = place.id !== undefined;
  const url = new URL(isCity ? `/search/${place.id}` : '/', window.location.origin).href;
  const title = isCity ? t.city.weatherIn(place.name) : APP_NAME;

  const share = async () => {
    // Older browsers and pages without HTTPS have no share sheet, whatever the types say.
    if ('share' in navigator) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Closed by the person. After any other failure the link can still be copied.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label={t.places.share}
        title={t.places.share}
        className={buttonClassName('secondary', 'size-11 shrink-0 border-border bg-sunken px-0')}
        onClick={() => void share()}>
        <Icon name={copyState === 'copied' ? 'check' : 'share'} size={18} className="shrink-0" />
      </button>
      {/* Outside the sky, whose colors are for text on a picture. */}
      {createPortal(
        <div
          role="status"
          className="pointer-events-none fixed inset-x-4 bottom-4 z-30 flex justify-center font-sans">
          {copyState !== 'idle' && (
            <p className="rounded-lg border border-border bg-card px-6 py-4 text-sm text-text shadow-popover transition motion-reduce:transition-none starting:translate-y-2 starting:opacity-0">
              {copyState === 'copied' ? t.places.linkCopied : t.places.linkCopyFailed}
            </p>
          )}
        </div>,
        document.body
      )}
    </>
  );
}
