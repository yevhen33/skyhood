import type { ReactElement, RefObject } from 'react';

interface HoneypotFieldProps {
  inputRef: RefObject<HTMLInputElement | null>;
}

/**
 * Invisible to people and assistive tech; bots that fill in every field give themselves away.
 * Browsers guess what to autofill from the place and the name: before the person's name Chrome puts
 * the email here, and in a field called "website" the company. So it's last, with a name that says nothing.
 */
export function HoneypotField({ inputRef }: HoneypotFieldProps): ReactElement {
  return (
    <div className="sr-only" aria-hidden="true">
      <input ref={inputRef} type="text" name="leave-empty" tabIndex={-1} autoComplete="off" />
    </div>
  );
}
