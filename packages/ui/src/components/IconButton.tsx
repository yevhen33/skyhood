import type { ComponentProps, ReactElement } from 'react';
import { classNames, ICON_BUTTON } from './classNames.ts';

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'aria-label'> {
  /** The only text a screen reader gets, so it's required. */
  label: string;
}

/** A round button, 44px on phones and 40px on wider screens, with an icon in the color of the text around it. */
export function IconButton({
  label,
  type = 'button',
  className,
  ...rest
}: IconButtonProps): ReactElement {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={classNames(ICON_BUTTON, className)}
      {...rest}
    />
  );
}
