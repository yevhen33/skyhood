import type { ReactElement } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button, buttonClassName } from '@skyhood/ui';
import { CloudHouse } from '../../components/CloudHouse/CloudHouse';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { skyUrl } from '../../lib/sky';

export default function NotFoundPage(): ReactElement {
  const t = useT();
  const text = usePageT().notFound;
  usePageMeta(text.meta.title, text.meta.description, { noIndex: true });
  const navigate = useNavigate();
  // The first page of a visit has nothing to go back to.
  const canGoBack = useLocation().key !== 'default';
  return (
    <div className="py-6 md:py-12">
      <div className="on-sky relative isolate flex min-h-130 flex-col items-center justify-center gap-6 overflow-hidden rounded-lg bg-navy px-6 py-12 text-center text-text md:min-h-120">
        <picture>
          <source media="(min-width: 48rem)" srcSet={skyUrl('clear', 'night', 'wide')} />
          <img
            src={skyUrl('clear', 'night', 'tall')}
            alt=""
            className="absolute inset-0 -z-10 size-full object-cover"
          />
        </picture>
        <CloudHouse className="w-24" />
        <div className="grid gap-3">
          <h1 className="text-2xl text-balance">{text.title}</h1>
          <p className="text-pretty">{text.lead}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className={buttonClassName('primary')}>
            {t.common.goHome}
          </Link>
          {canGoBack && (
            <Button variant="secondary" onClick={() => navigate(-1)}>
              {t.common.goBack}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
