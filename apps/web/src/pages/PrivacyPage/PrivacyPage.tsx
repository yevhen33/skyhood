import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { OWNER } from '../../config/owner';
import { INSTALL_STORAGE_KEY } from '../../pwa/installWay';
import { COORDINATE_PRECISION, LOCATION_ALLOWED_STORAGE_KEY } from '../../lib/geolocation';
import { THEME_STORAGE_KEY } from '../../store/themeStore';
import { UNITS_STORAGE_KEY } from '../../store/unitsStore';
import { PLACES_STORAGE_KEY } from '../../store/placesStore';
import { QUERY_CACHE_STORAGE_KEY } from '../../app/queryClient';
import { SESSION_STORAGE_KEY } from '../../api/supabase';
import { isAccountsEnabled, isForumEnabled } from '../../lib/accounts';
import { isMonitoringEnabled } from '../../lib/monitoring';
import { HIDDEN_ALERT_CITIES_STORAGE_KEY } from '../../lib/hiddenAlertCities';
import { PUSH_STORAGE_KEY } from '../../lib/leftoverPush';
import { isPushEnabled } from '../../lib/push';
import { isVisitCounterEnabled } from '../../lib/visits';
import { TextPage, TextSection as Section } from '../../components/TextPage/TextPage';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useT, type PageMessages } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { CHAT_PREFS_STORAGE_KEY } from '../../store/chatPrefsStore';
import { SYNC_STORAGE_KEY } from '../../store/syncStore';
import { LANGUAGE_STORAGE_KEY } from '../../store/languageStore';
import { classNames, TEXT_LINK } from '@skyhood/ui';

interface ThirdParty {
  id: keyof PageMessages['privacy']['services'];
  name: string;
  href: string;
}

const THIRD_PARTIES: ThirdParty[] = [
  { id: 'openMeteo', name: 'Open-Meteo', href: 'https://open-meteo.com/en/terms' },
  { id: 'openFreeMap', name: 'OpenFreeMap', href: 'https://openfreemap.org/privacy/' },
  {
    id: 'bigDataCloud',
    name: 'BigDataCloud',
    href: 'https://www.bigdatacloud.com/privacy-and-cookie-policy'
  },
  // Only in builds with error reporting configured (VITE_SENTRY_DSN).
  ...(isMonitoringEnabled()
    ? [{ id: 'sentry', name: 'Sentry', href: 'https://sentry.io/privacy/' } as const]
    : [])
];

const STORED_KEYS: { key: string; purpose: keyof PageMessages['privacy']['stored'] }[] = [
  { key: THEME_STORAGE_KEY, purpose: 'theme' },
  { key: LANGUAGE_STORAGE_KEY, purpose: 'language' },
  { key: UNITS_STORAGE_KEY, purpose: 'units' },
  { key: LOCATION_ALLOWED_STORAGE_KEY, purpose: 'locationAllowed' },
  { key: INSTALL_STORAGE_KEY, purpose: 'install' },
  { key: PLACES_STORAGE_KEY, purpose: 'places' },
  { key: QUERY_CACHE_STORAGE_KEY, purpose: 'queryCache' },
  ...(isPushEnabled()
    ? [
        { key: PUSH_STORAGE_KEY, purpose: 'push' } as const,
        { key: HIDDEN_ALERT_CITIES_STORAGE_KEY, purpose: 'alertCities' } as const
      ]
    : []),
  ...(isAccountsEnabled()
    ? [
        { key: SYNC_STORAGE_KEY, purpose: 'sync' } as const,
        { key: CHAT_PREFS_STORAGE_KEY, purpose: 'chatPrefs' } as const
      ]
    : [])
];

interface ExternalLinkProps {
  href: string;
  children: string;
}

function ExternalLink({ href, children }: ExternalLinkProps): ReactElement {
  const t = useT();
  return (
    <a href={href} target="_blank" rel="noreferrer" className={TEXT_LINK}>
      {children}
      <span className="sr-only">{t.common.opensInNewTab}</span>
    </a>
  );
}

export default function PrivacyPage(): ReactElement {
  const text = usePageT().privacy;
  usePageMeta(text.meta.title, text.meta.description);
  return (
    <TextPage title={text.title} lead={isAccountsEnabled() ? text.accounts.lead : text.lead}>
      <div>
        <Section title={text.locationTitle}>
          <p>{text.locationText(COORDINATE_PRECISION)}</p>
        </Section>

        <Section title={text.servicesTitle}>
          <p>{text.servicesIntro}</p>
          <dl className="grid gap-3">
            {THIRD_PARTIES.map(service => (
              <div key={service.id}>
                <dt className="font-medium">
                  <ExternalLink href={service.href}>{service.name}</ExternalLink>
                </dt>
                <dd className="text-sm">{text.services[service.id]}</dd>
              </div>
            ))}
          </dl>
          <p>{text.weatherBackup}</p>
          <p>{text.newsText}</p>
          <p>{text.hostingLogs}</p>
        </Section>

        {isVisitCounterEnabled() && (
          <Section title={text.visits.title}>
            <p>{text.visits.purpose}</p>
            <p>
              {text.visits.dataBefore}
              <ExternalLink href="https://vercel.com/docs/analytics/privacy-policy">
                Vercel Web Analytics
              </ExternalLink>
              {text.visits.dataAfter}
            </p>
            <p>{text.visits.notCollected}</p>
          </Section>
        )}

        {isAccountsEnabled() && (
          <Section title={text.accounts.title}>
            <p>{text.accounts.data}</p>
            <p>{text.accounts.friends}</p>
            <p>{text.accounts.presence}</p>
            {isPushEnabled() && <p>{text.accounts.alerts}</p>}
            <p>{text.accounts.sync}</p>
            {isForumEnabled() && <p>{text.accounts.forum}</p>}
            <p>{text.accounts.reports}</p>
            <p>{text.accounts.signIn}</p>
            <p>
              {text.accounts.emailsBefore}
              <ExternalLink href="https://resend.com/legal/privacy-policy">Resend</ExternalLink>
              {text.accounts.emailsAfter}
            </p>
            <p>{text.accounts.newsletter}</p>
            <p>
              {text.accounts.storageBefore}
              <ExternalLink href="https://supabase.com/privacy">Supabase</ExternalLink>
              {text.accounts.storageAfter}
            </p>
            <p>{text.accounts.session(SESSION_STORAGE_KEY)}</p>
            <p>
              {text.accounts.deletionBefore}
              <Link to="/account/settings" className={TEXT_LINK}>
                {text.accounts.deletionLink}
              </Link>
              {text.accounts.deletionAfter}
            </p>
          </Section>
        )}

        {isAccountsEnabled() && (
          <Section title={text.chat.title}>
            <p>{text.chat.messages}</p>
            <p>{text.chat.connection}</p>
          </Section>
        )}

        <Section title={text.messagesTitle}>
          <p>{text.messagesContent}</p>
          <p>{text.messagesLimit}</p>
          {/* With accounts the message is stored for the admin panel and only a notice is emailed (#174). */}
          {isAccountsEnabled() ? (
            <>
              <p>
                {text.messagesStoredDeliveryBefore}
                <ExternalLink href="https://resend.com/legal/privacy-policy">Resend</ExternalLink>
                {text.messagesStoredDeliveryAfter}
              </p>
              <p>{text.messagesStored}</p>
            </>
          ) : (
            <p>
              {text.messagesDeliveryBefore}
              <ExternalLink href="https://resend.com/legal/privacy-policy">Resend</ExternalLink>
              {text.messagesDeliveryAfter}
            </p>
          )}
          <p>
            {text.messagesDeletionBefore}
            <Link to="/about#feedback" className={TEXT_LINK}>
              {text.messagesDeletionLink}
            </Link>
            {text.messagesDeletionAfter}
          </p>
        </Section>

        <Section title={text.storageTitle}>
          <p>
            {text.storageIntroBefore}
            <code>localStorage</code>
            {text.storageIntroAfter}
          </p>
          <dl className="grid gap-3">
            {STORED_KEYS.map(item => (
              <div key={item.key}>
                <dt className="font-medium text-text">
                  <code>{item.key}</code>
                </dt>
                <dd className="text-sm">{text.stored[item.purpose]}</dd>
              </div>
            ))}
          </dl>
          <p>{text.offlineCopies}</p>
          <p>{text.clearStorage}</p>
        </Section>

        <Section title={text.ownerTitle}>
          <p>
            {text.ownerBefore}
            {OWNER.name}
            {text.ownerContact}
            <a href={`mailto:${OWNER.email}`} className={classNames(TEXT_LINK, 'wrap-anywhere')}>
              {OWNER.email}
            </a>
            .
          </p>
        </Section>
      </div>
    </TextPage>
  );
}
