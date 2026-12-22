import type { ReactElement, ReactNode } from 'react';
import { CARD, classNames } from '@skyhood/ui';
import { Icon, type IconName } from '../Icon/Icon';

interface NoticeProps {
  icon: IconName;
  title: string;
  text: string;
  /** A button or a link. */
  action?: ReactNode;
  /** More under the message, over the whole width. */
  details?: ReactNode;
}

/** A message above the content of a page that doesn't replace it. */
export function Notice({ icon, title, text, action, details }: NoticeProps): ReactElement {
  return (
    <div
      className={classNames(
        CARD,
        'flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 md:px-6'
      )}>
      <div className="flex flex-[1_1_16rem] gap-3">
        <Icon name={icon} size={20} className="mt-0.5 shrink-0 text-accent" />
        <div className="grid gap-0.5">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-text-secondary">{text}</p>
        </div>
      </div>
      {action}
      {details && <div className="w-full empty:hidden has-[>[hidden]]:hidden">{details}</div>}
    </div>
  );
}
