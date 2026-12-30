import type { ComponentProps, ReactElement } from 'react';
import { buttonClassName, type ButtonVariant } from './classNames.ts';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
}

/** A pill button: 44px on phones, large enough for touch, and 40px on wider screens. */
export function Button({
  variant = 'primary',
  type = 'button',
  className,
  ...rest
}: ButtonProps): ReactElement {
  return <button type={type} className={buttonClassName(variant, className)} {...rest} />;
}
