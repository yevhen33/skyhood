/** Joins class names and drops the empty ones. */
export function classNames(...names: (string | false | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

export const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

/** The look of a link inside a text. */
export const TEXT_LINK = classNames(
  'rounded-2xs text-accent underline underline-offset-4 hover:decoration-2',
  FOCUS_RING
);

/** Shared with links that look like an icon button. */
export const ICON_BUTTON = classNames(
  'inline-flex size-11 md:size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 transition-colors hover:bg-current/8 active:bg-current/14 aria-disabled:cursor-not-allowed aria-disabled:bg-transparent aria-disabled:opacity-30',
  FOCUS_RING
);

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'text';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'border-transparent bg-primary px-5 text-on-primary not-disabled:hover:bg-primary/88 not-disabled:active:bg-primary/78',
  secondary:
    'border-border-strong bg-card px-5 text-text not-disabled:hover:bg-sunken not-disabled:active:border-text',
  // Irreversible actions only, such as a ban: on-primary is readable on danger in both themes.
  danger:
    'border-transparent bg-danger px-5 text-on-primary not-disabled:hover:bg-danger/88 not-disabled:active:bg-danger/78',
  text: 'border-transparent bg-transparent px-3 text-accent not-disabled:hover:bg-accent-soft not-disabled:active:border-accent'
};

/** The look of a button, for links that stand next to buttons. */
export function buttonClassName(variant: ButtonVariant, className?: string): string {
  return classNames(
    'inline-flex min-h-11 md:min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border py-2 font-sans text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40',
    FOCUS_RING,
    VARIANTS[variant],
    className
  );
}

/** The surface of a card, for elements that aren't a titled section. */
export const CARD = 'rounded-lg border border-border bg-card font-sans text-text';

/** Phones, also on their side: where a dialog with `isFullScreenOnPhone` takes the whole screen. */
export const FULL_SCREEN_QUERY = '(max-width: 39.99rem), (max-height: 30rem)';
