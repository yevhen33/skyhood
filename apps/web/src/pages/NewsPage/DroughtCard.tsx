import type { ReactElement } from 'react';
import { Card, TEXT_LINK } from '@skyhood/ui';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { formatArea } from '../../lib/countries';
import type { Drought } from '../../lib/newsSchema';

/** Droughts going on now: each one changes slowly, so they sit beside the list, not in it. */
export function DroughtCard({ droughts }: { droughts: Drought[] }): ReactElement {
  const t = useT();
  const text = usePageT().news;
  return (
    <Card title={text.drought.title}>
      <p className="mt-2 text-sm text-text-secondary">{text.drought.text}</p>
      <ul className="mt-3 grid gap-3">
        {droughts.map(drought => (
          <li key={drought.id}>
            <a href={drought.url} target="_blank" rel="noreferrer" className={TEXT_LINK}>
              {formatArea(drought.countries, t.locale, text.regions, text.andMore)}
              <span className="sr-only">{t.common.opensInNewTab}</span>
            </a>
            <span className="block text-sm text-text-muted">
              {text.since(
                // With the day, Ukrainian and Russian put the month in the right case.
                new Date(`${drought.since}T00:00:00Z`).toLocaleDateString(t.locale, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC'
                })
              )}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
