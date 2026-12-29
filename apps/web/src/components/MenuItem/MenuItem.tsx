import type { ReactElement } from 'react';
import { classNames, FOCUS_RING, usePopoverClose } from '@skyhood/ui';

interface MenuItemProps {
  label: string;
  isDanger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

/** One line of a menu in a Popover. */
export function MenuItem({ label, isDanger, disabled, onSelect }: MenuItemProps): ReactElement {
  const close = usePopoverClose();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        // First: a dialog that the action opens takes the focus from the menu's button.
        close();
        onSelect();
      }}
      className={classNames(
        'flex min-h-11 w-full cursor-pointer items-center rounded-md px-3 text-left text-sm hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50',
        FOCUS_RING,
        isDanger && 'text-danger'
      )}>
      {label}
    </button>
  );
}
