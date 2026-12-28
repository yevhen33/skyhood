import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { classNames, FOCUS_RING } from '@skyhood/ui';
import { useT } from '../../i18n';

const LINK = classNames(
  'inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:underline md:min-h-6',
  FOCUS_RING
);

interface FooterProps {
  className?: string;
}

export function Footer({ className }: FooterProps): ReactElement {
  const t = useT();
  return (
    <footer
      className={classNames(
        'border-t border-border bg-bg font-sans text-sm text-text-muted',
        className
      )}>
      <div className="mx-auto flex max-w-308 flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-4 md:py-6">
        <nav
          aria-label={t.layout.footerNav}
          className="flex flex-wrap items-center gap-x-6 max-md:text-text md:gap-x-2">
          {/* In the header where it has room. */}
          <Link to="/news" className={classNames(LINK, 'min-[22.4rem]:hidden')}>
            {t.layout.nav.news}
          </Link>
          {/* On desktop it is in the header. */}
          <Link to="/about" className={classNames(LINK, 'md:hidden')}>
            {t.layout.nav.about}
          </Link>
          <span className="max-md:hidden">{t.layout.copyright(new Date().getFullYear())} ·</span>
          <Link to="/privacy" className={LINK}>
            {t.layout.privacy}
          </Link>
          <Link to="/terms" className={LINK}>
            {t.layout.terms}
          </Link>
        </nav>
        <p>
          {t.layout.weatherDataBy}{' '}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className={LINK}>
            Open-Meteo.com
            <span className="sr-only">{t.common.opensInNewTab}</span>
          </a>
          , {t.layout.placesDataBy}{' '}
          <a href="https://www.geonames.org/" target="_blank" rel="noreferrer" className={LINK}>
            GeoNames
            <span className="sr-only">{t.common.opensInNewTab}</span>
          </a>
        </p>
      </div>
    </footer>
  );
}
