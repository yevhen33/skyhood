import { classNames, FOCUS_RING } from '@skyhood/ui';

/** The quiet buttons under a conversation or a reply. */
export function actionClassName(isOn = false): string {
  return classNames(
    'inline-flex min-h-11 md:min-h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors hover:bg-sunken',
    isOn ? 'text-danger' : 'text-text-secondary',
    FOCUS_RING
  );
}
