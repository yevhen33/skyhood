import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { CARD, classNames, FOCUS_RING } from '@skyhood/ui';
import { getLanguage, getMessages } from '@/i18n';
import { loadOverview, type Overview } from '@/lib/overview';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.overview };
}

/** Chart units: each day gets a step, the bar fills it minus a gap. */
const BAR_STEP = 10;
const BAR_GAP = 3;
const CHART_HEIGHT = 100;
/** Even a day without sign-ups shows a sliver, so the axis reads as 30 days. */
const MIN_BAR = 1;

interface StatProps {
  label: string;
  value: string;
  sub: string;
  href?: string;
  openLabel: string;
}

function Stat({ label, value, sub, href, openLabel }: StatProps): ReactElement {
  const body = (
    <>
      <span className="text-sm font-medium text-text-secondary">{label}</span>
      <span className="text-2xl tabular-nums">{value}</span>
      <span className="text-sm text-text-secondary">{sub}</span>
    </>
  );
  const box = classNames(CARD, 'grid content-start gap-2 p-5 md:px-6');
  return href ? (
    <Link
      href={href}
      aria-label={`${label}: ${value}. ${sub}. ${openLabel}`}
      className={classNames(box, 'transition-colors hover:bg-sunken', FOCUS_RING)}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

export default async function OverviewPage(): Promise<ReactElement> {
  const [messages, language] = await Promise.all([getMessages(), getLanguage()]);
  const text = messages.overview;
  const number = new Intl.NumberFormat(language);
  const n = (value: number) => number.format(value);

  let overview: Overview | null;
  try {
    overview = await loadOverview();
  } catch (error) {
    console.error('Loading the overview failed', error instanceof Error ? error.message : error);
    overview = null;
  }

  const header = (
    <header className="grid gap-2">
      <h1 className="text-2xl">{messages.nav.overview}</h1>
      <p className="text-text-secondary">{text.lead}</p>
    </header>
  );
  if (!overview) {
    return (
      <div className="grid gap-6">
        {header}
        <p role="alert" className="text-danger">
          {text.loadFailed}
        </p>
      </div>
    );
  }

  const peak = Math.max(1, ...overview.signups.map(day => day.count));
  const dayName = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(language, {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC'
    });
  const first = overview.signups.at(0);
  const last = overview.signups.at(-1);

  return (
    <div className="grid max-w-6xl gap-6">
      {header}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label={text.accounts}
          value={n(overview.accounts)}
          sub={text.accountsNew(n(overview.accounts7), n(overview.accounts30))}
          openLabel={text.open}
        />
        <Stat
          label={text.active}
          value={n(overview.active30)}
          sub={text.activeSub(n(overview.active7))}
          openLabel={text.open}
        />
        <Stat
          label={text.reports}
          value={n(overview.reportedNew + overview.reportedInProgress)}
          sub={text.reportsSub(n(overview.reportedNew), n(overview.reportedInProgress))}
          href="/reports"
          openLabel={text.open}
        />
        <Stat
          label={text.restricted}
          value={n(overview.restricted)}
          sub={text.restrictedSub}
          openLabel={text.open}
        />
        {overview.newMessages !== null && (
          <Stat
            label={text.messages}
            value={n(overview.newMessages)}
            sub={text.messagesSub}
            href="/messages"
            openLabel={text.open}
          />
        )}
      </div>

      <section
        aria-labelledby="signups-title"
        className={classNames(CARD, 'grid gap-4 p-5 md:px-6')}>
        <div className="grid gap-1">
          <h2 id="signups-title" className="text-lg font-medium">
            {text.signupsTitle}
          </h2>
          <p className="text-sm text-text-secondary">{text.signupsLead}</p>
        </div>
        {/* SVG, not styled divs: the CSP allows no inline styles. The list below is for screen readers. */}
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${overview.signups.length * BAR_STEP} ${CHART_HEIGHT}`}
          preserveAspectRatio="none"
          className="h-40 w-full fill-accent">
          {overview.signups.map((day, index) => {
            const height = Math.max(MIN_BAR, (day.count / peak) * CHART_HEIGHT);
            return (
              <rect
                key={day.day}
                x={index * BAR_STEP + BAR_GAP / 2}
                y={CHART_HEIGHT - height}
                width={BAR_STEP - BAR_GAP}
                height={height}
                rx={1}>
                <title>{text.signupsDay(dayName(day.day), n(day.count))}</title>
              </rect>
            );
          })}
        </svg>
        <div aria-hidden="true" className="flex justify-between text-xs text-text-secondary">
          <span>{first && dayName(first.day)}</span>
          <span>{last && dayName(last.day)}</span>
        </div>
        <ul className="sr-only">
          {overview.signups.map(day => (
            <li key={day.day}>{text.signupsDay(dayName(day.day), n(day.count))}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
