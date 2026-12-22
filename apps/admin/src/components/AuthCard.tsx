import type { ReactElement, ReactNode } from 'react';
import { CARD, Wordmark } from '@skyhood/ui';
import { AdminTag } from './AdminTag';

interface AuthCardProps {
  title: string;
  lead: string;
  children?: ReactNode;
}

/** Sign-in, second factor and "no access": one card in the middle of the screen. */
export function AuthCard({ title, lead, children }: AuthCardProps): ReactElement {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 py-12">
      <div className={`${CARD} grid w-full max-w-110 gap-6 p-6 sm:p-8`}>
        <div className="flex items-center gap-2 text-text">
          <Wordmark label="Skyhood" />
          <AdminTag />
        </div>
        <div className="grid gap-2">
          <h1 className="text-2xl text-balance">{title}</h1>
          <p className="text-pretty text-text-secondary">{lead}</p>
        </div>
        {children}
      </div>
    </main>
  );
}
