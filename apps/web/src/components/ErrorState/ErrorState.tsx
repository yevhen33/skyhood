import type { ReactElement, ReactNode } from 'react';
import { Button, CARD, classNames } from '@skyhood/ui';
import { useT } from '../../i18n';
import { Icon } from '../Icon/Icon';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  /** Another way out, next to "Try again". */
  action?: ReactNode;
}

export function ErrorState({ title, message, onRetry, action }: ErrorStateProps): ReactElement {
  const t = useT();
  return (
    <div
      role="alert"
      // Keeps the page as tall as while it was loading (see Layout), so the footer doesn't jump up.
      data-error
      className={classNames(
        CARD,
        'flex min-h-105 flex-col items-center justify-center gap-4 p-6 text-center'
      )}>
      <span className="flex size-16 items-center justify-center rounded-full bg-sunken text-text-secondary">
        <Icon name="cloud" size={28} />
      </span>
      <div className="grid gap-2">
        <h2 className="font-sans text-xl text-balance">{title ?? t.common.somethingWentWrong}</h2>
        <p className="max-w-110 text-text-secondary">{message}</p>
      </div>
      {(onRetry || action) && (
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          {onRetry && <Button onClick={onRetry}>{t.common.tryAgain}</Button>}
          {action}
        </div>
      )}
    </div>
  );
}
