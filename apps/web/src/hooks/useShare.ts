import { useEffect, useState } from 'react';

const MESSAGE_MS = 4000;

export type CopyState = 'idle' | 'copied' | 'failed';

/** Opens the system's share sheet, or copies the link where there is none. */
export function useShare(title: string, url: string): [CopyState, () => Promise<void>] {
  const [copyState, setCopyState] = useState<CopyState>('idle');

  useEffect(() => {
    if (copyState === 'idle') return;
    const timer = setTimeout(() => setCopyState('idle'), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [copyState]);

  const share = async () => {
    // Older browsers and pages without HTTPS have no share sheet, whatever the types say.
    if ('share' in navigator) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Closed by the person, or already open after a double click. After any other failure the
        // link can still be copied.
        if (
          error instanceof DOMException &&
          (error.name === 'AbortError' || error.name === 'InvalidStateError')
        ) {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return [copyState, share];
}
