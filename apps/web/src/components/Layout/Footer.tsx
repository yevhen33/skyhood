import { FROM_THE_TOP } from './fromTheTop';
import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router';
import { classNames, FOCUS_RING, Wordmark } from '@skyhood/ui';
import { FORUM_PATH } from '../../config/forumPaths';
import { FOOTER_CITIES } from '../../config/footerCities';
import { APP_NAME } from '../../config/pageHead';
import { REPOSITORY_URL } from '../../config/project';
import { useT } from '../../i18n';
import { hasAccountEntry, hasStoredSession, isForumEnabled } from '../../lib/accounts';

const LINK = classNames(
  'inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:underline md:min-h-9',
  FOCUS_RING
);
const INLINE_LINK = classNames('rounded-sm underline-offset-4 hover:underline', FOCUS_RING);
const BIG_LINK = classNames(
  'inline-flex min-h-11 items-center rounded-sm text-xl hover:text-accent',
  FOCUS_RING
);
const ACTION = classNames(
  'inline-flex min-h-11 items-center rounded-sm text-base font-medium text-text underline underline-offset-4 hover:text-accent',
  FOCUS_RING
);
const TITLE = 'font-sans text-base font-medium text-text';
/** On desktop the second column is twice as wide and starts at the same place in every row. */
const ROW = 'grid gap-8 py-8 md:py-12 lg:grid-cols-3';

/** The sections everybody knows. New ones are only on the forum itself. */
const SECTIONS = ['weather', 'travel', 'skyhood'] as const;

interface OutsideLinkProps {
  href: string;
  /** Inside a sentence, where a tall link would push the lines apart. */
  isInline?: boolean;
  children: ReactNode;
}

function OutsideLink({ href, isInline, children }: OutsideLinkProps): ReactElement {
  const t = useT();
  return (
    <a href={href} target="_blank" rel="noreferrer" className={isInline ? INLINE_LINK : LINK}>
      {children}
      <span className="sr-only">{t.common.opensInNewTab}</span>
    </a>
  );
}

interface FooterProps {
  /** The account pages: one quiet line instead of the whole map of the site. */
  isShort?: boolean;
  className?: string;
}

function DataSources(): ReactElement {
  const t = useT().layout;
  return (
    <p>
      {t.weatherDataBy}{' '}
      <OutsideLink isInline href="https://open-meteo.com/">
        Open-Meteo.com
      </OutsideLink>
      , {t.placesDataBy}{' '}
      <OutsideLink isInline href="https://www.geonames.org/">
        GeoNames
      </OutsideLink>
    </p>
  );
}

function ShortFooter(): ReactElement {
  const t = useT().layout;
  return (
    <footer className="border-t border-border bg-bg font-sans text-sm text-text-muted">
      <div className="mx-auto flex max-w-308 flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-4">
        <nav aria-label={t.footerNav}>
          <ul className="flex flex-wrap items-center gap-x-6">
            <li className="max-md:hidden">{t.copyright(new Date().getFullYear())}</li>
            {/* Wider screens have it in the header. */}
            <li className="md:hidden">
              <Link to="/about" className={LINK}>
                {t.nav.about}
              </Link>
            </li>
            <li>
              <Link to="/privacy" className={LINK}>
                {t.privacy}
              </Link>
            </li>
            <li>
              <Link to="/terms" className={LINK}>
                {t.terms}
              </Link>
            </li>
          </ul>
        </nav>
        <DataSources />
      </div>
    </footer>
  );
}

function FullFooter({ className }: Pick<FooterProps, 'className'>): ReactElement {
  const t = useT();
  const { nav, footer: text } = t.layout;
  const hasForum = isForumEnabled();
  return (
    <footer
      className={classNames(
        'border-t border-border bg-bg font-sans text-sm text-text-secondary',
        className
      )}>
      <div className="mx-auto grid max-w-308 divide-y divide-border px-4">
        <div className={ROW}>
          <nav aria-label={t.layout.footerNav} className="text-text">
            <ul>
              {(
                [
                  ['/', nav.home],
                  ['/news', nav.news],
                  ...(hasForum ? [[FORUM_PATH, nav.forum] as const] : []),
                  ['/about', nav.about]
                ] as const
              ).map(([to, label]) => (
                <li key={to}>
                  <Link to={to} className={BIG_LINK}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {hasAccountEntry() && (
            <div className="grid content-start gap-2 lg:col-span-2">
              <h2 className="text-2xl text-text">{text.warnings}</h2>
              <p>
                {hasStoredSession() ? (
                  <Link to="/account/settings" className={ACTION}>
                    {text.setUp}
                  </Link>
                ) : (
                  <Link to="/account" className={ACTION}>
                    {text.join}
                  </Link>
                )}
              </p>
              <p>{text.warningsText}</p>
            </div>
          )}
        </div>
        <div className={ROW}>
          <div>
            <h2 className={TITLE}>{text.ideaTitle}</h2>
            <p className="mt-2">{text.ideaText}</p>
            <Link to="/about#feedback" className={ACTION}>
              {text.write}
            </Link>
          </div>
          <div className="flex gap-8 max-md:flex-col lg:col-span-2">
            <nav aria-labelledby="footer-cities" className="flex-1">
              <h2 id="footer-cities" className={TITLE}>
                {text.citiesTitle}
              </h2>
              <ul className="mt-3 columns-2 md:columns-3">
                {FOOTER_CITIES.map((id, index) => (
                  <li key={id}>
                    <Link to={`/search/${id}`} className={LINK}>
                      {text.cities[index]}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            {hasForum && (
              <nav aria-labelledby="footer-forum">
                <h2 id="footer-forum" className={TITLE}>
                  {nav.forum}
                </h2>
                <ul className="mt-3 columns-2 md:columns-1">
                  {SECTIONS.map(section => (
                    <li key={section}>
                      <Link
                        to={`${FORUM_PATH}?topic=${section}`}
                        state={FROM_THE_TOP}
                        className={LINK}>
                        {text.sections[section]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </div>
        <div className={ROW}>
          <div className="text-text">
            <Wordmark label={APP_NAME} />
          </div>
          <div className="grid gap-2 lg:col-span-2">
            <DataSources />
            <p className="flex flex-wrap items-center gap-x-6">
              <span>{t.layout.copyright(new Date().getFullYear())}</span>
              <Link to="/terms" className={LINK}>
                {t.layout.terms}
              </Link>
              <Link to="/privacy" className={LINK}>
                {t.layout.privacy}
              </Link>
              <OutsideLink href={REPOSITORY_URL}>{text.source}</OutsideLink>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function Footer({ isShort, className }: FooterProps): ReactElement {
  return isShort ? <ShortFooter /> : <FullFooter className={className} />;
}
