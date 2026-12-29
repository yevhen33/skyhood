import { useId, useState, type ReactElement } from 'react';
import { Button, CARD, classNames, Dialog, FOCUS_RING, Switch } from '@skyhood/ui';
import {
  AlertsError,
  MAX_ALERT_PLACES,
  type AlertCity,
  type AlertSettings
} from '../../api/alerts';
import { Icon, type IconName } from '../../components/Icon/Icon';
import {
  useAlertReader,
  useAlerts,
  useConnectAlerts,
  usePushSupport,
  useSaveAlerts,
  useSyncAlerts,
  useTestAlert,
  useTurnOffAlerts,
  useTurnOnAlerts,
  type AlertsChange
} from '../../hooks/useAlerts';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { hiddenAlertCities, saveHiddenAlertCities } from '../../lib/hiddenAlertCities';
import { isPushEnabled, PushRefusedError } from '../../lib/push';
import { useInstallStore } from '../../pwa/install';
import { InstallSteps } from '../../pwa/InstallSteps';
import { useSavedPlaces, type SavedPlace } from '../../store/placesStore';
import { AlertKindsPanel, AlertPlacesPanel, AlertQuietPanel } from './AlertPanels';
import { RowIcon } from './SwitchRow';

const DEFAULTS = {
  kinds: ['storm', 'wind', 'heat', 'frost'],
  quietFrom: '22:00',
  quietTo: '07:00'
} satisfies Partial<AlertSettings>;

const toCity = ({ id, name, latitude, longitude }: SavedPlace): AlertCity => ({
  id,
  name,
  latitude,
  longitude
});

type Panel = 'kinds' | 'places' | 'quiet';

interface RowProps {
  icon: IconName;
  title: string;
  value: string;
  isMissing?: boolean;
  onClick: () => void;
}

function Row({ icon, title, value, isMissing, onClick }: RowProps): ReactElement {
  return (
    <li>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onClick}
        className={classNames(
          'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md py-2 text-left transition-colors hover:bg-sunken',
          FOCUS_RING
        )}>
        <RowIcon name={icon} />
        <span className="grid min-w-0 flex-1">
          <span className="font-medium">{title}</span>
          <span
            className={classNames(
              'text-sm wrap-anywhere',
              isMissing ? 'text-danger' : 'text-text-secondary'
            )}>
            {value}
          </span>
        </span>
        <Icon name="chevron" size={20} className="shrink-0 text-text-muted" />
      </button>
    </li>
  );
}

interface AlertRowsProps {
  settings: AlertSettings;
  /** How many times saving has failed: the time fields then start again from what is stored. */
  failures: number;
  hasFailed: boolean;
  onChange: (change: AlertsChange) => void;
}

/** What is chosen, each line with a window to change it. */
function AlertRows({ settings, failures, hasFailed, onChange }: AlertRowsProps): ReactElement {
  const t = useT();
  const text = usePageT().account.alerts;
  const [panel, setPanel] = useState<Panel | null>(null);
  // The window keeps its content while it slides away.
  const [lastPanel, setLastPanel] = useState<Panel>('kinds');
  const open = (next: Panel) => {
    setPanel(next);
    setLastPanel(next);
  };
  const titles = { kinds: text.kindsWindow, places: text.placesTitle, quiet: text.quietTitle };
  // "Storm, strong wind": a list, so only its first word has a capital letter.
  const kinds = settings.kinds
    .map((kind, index) => (index === 0 ? text.kinds[kind] : text.kinds[kind].toLowerCase()))
    .join(', ');
  const places = settings.places.map(place => place.name).join(', ');
  const hasQuietHours = settings.quietFrom !== settings.quietTo;

  return (
    <>
      <ul className="divide-y divide-border">
        <Row
          icon="bell"
          title={text.kindsTitle}
          value={kinds || text.noKinds}
          isMissing={!kinds}
          onClick={() => open('kinds')}
        />
        <Row
          icon="location"
          title={text.placesTitle}
          value={places || text.noPlaces}
          isMissing={!places}
          onClick={() => open('places')}
        />
        <Row
          icon="moon"
          title={text.quietTitle}
          value={hasQuietHours ? `${settings.quietFrom} – ${settings.quietTo}` : text.noQuiet}
          onClick={() => open('quiet')}
        />
      </ul>
      <Dialog
        open={panel !== null}
        onClose={() => setPanel(null)}
        title={titles[lastPanel]}
        closeLabel={t.common.done}
        hasSearch={lastPanel === 'places'}>
        {lastPanel === 'kinds' && <AlertKindsPanel settings={settings} onChange={onChange} />}
        {lastPanel === 'places' && <AlertPlacesPanel settings={settings} onChange={onChange} />}
        {lastPanel === 'quiet' && (
          <AlertQuietPanel key={failures} settings={settings} onChange={onChange} />
        )}
        {/* The message of the card is behind this window. Always mounted, to be announced. */}
        <p role="status" className="text-sm text-danger empty:sr-only">
          {hasFailed && text.failed}
        </p>
      </Dialog>
    </>
  );
}

interface AlertsSettingsProps {
  me: string;
  /** A suspended person can only turn the warnings off. */
  canEdit: boolean;
}

/** Apart from the card, so that its message goes away together with the warnings. */
function TestAlert({ me }: Pick<AlertsSettingsProps, 'me'>): ReactElement {
  const text = usePageT().account.alerts;
  const { mutate, isPending, isSuccess, error } = useTestAlert(me);
  const isTooSoon = error instanceof AlertsError && error.status === 429;

  return (
    <div className="grid justify-items-start gap-2">
      <Button variant="secondary" disabled={isPending} onClick={() => mutate()}>
        {text.test}
      </Button>
      <p role="status" className="text-sm empty:sr-only">
        {isPending && text.testSending}
        {isSuccess && text.testSent}
        {isTooSoon && text.testTooSoon}
        {error && !isTooSoon && <span className="text-danger">{text.failed}</span>}
      </p>
    </div>
  );
}

function AlertsCard({ me, canEdit }: AlertsSettingsProps): ReactElement | null {
  const text = usePageT().account.alerts;
  const titleId = useId();
  const { data: alerts } = useAlerts(me);
  const reader = useAlertReader();
  const favorites = useSavedPlaces('favorites');
  const isInstalled = useInstallStore(state => state.isInstalled);
  const save = useSaveAlerts(me);
  const turnOn = useTurnOnAlerts(me);
  const connect = useConnectAlerts(me);
  const turnOff = useTurnOffAlerts(me);
  const support = usePushSupport(isInstalled);
  const settings = alerts?.settings ?? null;

  useSyncAlerts(me, canEdit, save);
  const hasSaveFailed = save.failure.error !== null;

  // Until it loads, or if it can't, the card waits: the rest of the account works without it.
  if (!alerts || (!settings && !canEdit)) return null;

  const isBusy = turnOn.isPending || connect.isPending || turnOff.isPending;
  // The switch shows where it is going while the browser asks for the permission.
  const isOn = turnOn.isPending || (settings !== null && !turnOff.isPending);
  const errors = [save, turnOn, connect, turnOff].flatMap(({ failure }) => failure.error ?? []);
  const hasFailed = errors.some(error => !(error instanceof PushRefusedError));
  const isBlocked = support === 'blocked';

  return (
    <section aria-labelledby={titleId} className={classNames(CARD, 'grid gap-4 p-5 md:p-8')}>
      <div className="flex items-center justify-between gap-4">
        <div className="grid gap-1">
          <h2 id={titleId} className="text-lg font-medium">
            {text.title}
          </h2>
          <p className="text-sm text-text-secondary">{text.text}</p>
        </div>
        {(settings || support === 'ready') && (
          <Switch
            aria-labelledby={titleId}
            checked={isOn}
            // Not `disabled`: that would drop the focus.
            aria-disabled={isBusy || undefined}
            onChange={() => {
              if (isBusy) return;
              if (settings) {
                // Those that get warnings now come back with them, also after a deletion that failed.
                const { places } = settings;
                saveHiddenAlertCities(
                  hiddenAlertCities().filter(id => !places.some(place => place.id === id))
                );
                turnOff.mutate(undefined);
              } else {
                const hidden = hiddenAlertCities();
                turnOn.mutate({
                  ...DEFAULTS,
                  ...reader,
                  places: favorites
                    .filter(({ id }) => !hidden.includes(id))
                    .slice(0, MAX_ALERT_PLACES)
                    .map(toCity)
                });
              }
            }}
          />
        )}
      </div>
      {settings && canEdit && (
        <AlertRows
          settings={settings}
          failures={save.failure.count}
          hasFailed={hasSaveFailed}
          onChange={save.mutate}
        />
      )}
      {settings && canEdit && !alerts.isHere && support === 'ready' && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-sm">{text.notHere}</p>
          <Button
            variant="secondary"
            // Changes wait for each other, and Safari asks for the permission only right after a click.
            disabled={isBusy || save.isPending}
            onClick={() => connect.mutate(undefined)}>
            {text.connect}
          </Button>
        </div>
      )}
      {settings && canEdit && alerts.isHere && support === 'ready' && <TestAlert me={me} />}
      {support === 'install' && (
        <div className="grid gap-4 text-sm">
          <p>{text.install}</p>
          <InstallSteps />
          <p>{text.installThen}</p>
        </div>
      )}
      {support === 'unsupported' && <p className="text-sm">{text.unsupported}</p>}
      {/* Always mounted, so that the change is announced. */}
      <p role="status" className="text-sm empty:sr-only">
        {isBlocked && text.blocked}
        {!isBlocked && hasFailed && <span className="text-danger">{text.failed}</span>}
      </p>
      <p className="text-xs text-text-muted">{text.note}</p>
    </section>
  );
}

/** Push warnings about dangerous weather (#74). */
export function AlertsSettings(props: AlertsSettingsProps): ReactElement | null {
  return isPushEnabled() ? <AlertsCard {...props} /> : null;
}
