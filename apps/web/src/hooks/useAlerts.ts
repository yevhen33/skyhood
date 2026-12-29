import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addPushDevice,
  AlertsError,
  loadAlerts,
  removePushDevice,
  saveAlerts,
  sendTestAlert,
  turnOffAlerts,
  type AlertReaderSettings,
  type AlertSettings,
  type OwnAlerts
} from '../api/alerts';
import { getPlaceById } from '../api/openMeteo';
import { useLanguage } from '../i18n';
import { reportError } from '../lib/monitoring';
import {
  currentPushDevice,
  currentPushEndpoint,
  getPushSupport,
  hasPushMoved,
  isPushOfAnother,
  PushRefusedError,
  type PushSupport,
  rememberPush,
  subscribeToPush,
  unsubscribeFromPush
} from '../lib/push';
import { useUnitsStore } from '../store/unitsStore';
import { ALERTS_QUERY_KEY, PEOPLE_QUERY_KEY } from './usePeople';

interface AlertsHere extends OwnAlerts {
  /** Whether this browser gets the warnings. */
  isHere: boolean;
}

// Under the people key: signing out forgets them.
const alertsKey = (me: string) => [...ALERTS_QUERY_KEY, me];

async function loadAlertsHere(me: string): Promise<AlertsHere> {
  const [alerts, endpoint] = await Promise.all([loadAlerts(me), currentPushEndpoint()]);
  return { ...alerts, isHere: endpoint !== null && alerts.endpoints.includes(endpoint) };
}

export function useAlerts(me: string) {
  return useQuery({
    queryKey: alertsKey(me),
    queryFn: () => loadAlertsHere(me),
    // Maybe changed on another device in the meantime.
    refetchOnWindowFocus: true
  });
}

/**
 * The names of these cities in the current language, by id; those that can't be looked up are left
 * out. Not among the queries for the weather: those stay in the browser after signing out.
 */
function useCityNames(ids: number[]): Record<number, string> | undefined {
  const language = useLanguage();
  const { data } = useQuery({
    queryKey: [...PEOPLE_QUERY_KEY, 'city-names', language, ids],
    enabled: ids.length > 0,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const places = await Promise.allSettled(ids.map(id => getPlaceById(id, language, signal)));
      return Object.fromEntries(
        places.flatMap((place, index) =>
          // Trimmed, as the database stores it: otherwise the two would differ forever.
          place.status === 'fulfilled' ? [[ids[index], place.value.name.trim()]] : []
        )
      );
    }
  });
  return data;
}

function onReturn(notify: () => void): () => void {
  window.addEventListener('focus', notify);
  document.addEventListener('visibilitychange', notify);
  return () => {
    window.removeEventListener('focus', notify);
    document.removeEventListener('visibilitychange', notify);
  };
}

/** Looked at again when the person comes back, maybe from allowing notifications in the settings. */
export function usePushSupport(isInstalled: boolean): PushSupport {
  return useSyncExternalStore(onReturn, () => getPushSupport(isInstalled));
}

/** What the server needs to know to write in the person's language, units and time. */
export function useAlertReader(): AlertReaderSettings {
  const language = useLanguage();
  const temperatureUnit = useUnitsStore(state => state.temperature);
  const windUnit = useUnitsStore(state => state.windSpeed);
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return { language, temperatureUnit, windUnit, timeZone };
}

/** What changes, worked out from the settings as they are: another device may have changed the rest. */
export type AlertsChange = (settings: AlertSettings) => Partial<AlertSettings>;

interface AlertsMutation<Variables> {
  run: (variables: Variables) => Promise<void>;
  /** What to show before the answer. */
  preview?: (alerts: AlertsHere, variables: Variables) => AlertsHere;
}

/**
 * All changes go one after another. After the last of them the stored settings are read again, and
 * `failure` tells whether something couldn't be saved: `count` goes up each time.
 */
function useAlertsMutation<Variables>(me: string, { run, preview }: AlertsMutation<Variables>) {
  const queryClient = useQueryClient();
  const queryKey = alertsKey(me);
  const mutationKey = ['change', ...queryKey];
  const errorRef = useRef<Error | null>(null);
  const [failure, setFailure] = useState<{ count: number; error: Error | null }>({
    count: 0,
    error: null
  });
  const { mutate, isPending } = useMutation({
    mutationKey,
    scope: { id: mutationKey.join() },
    mutationFn: run,
    onMutate: async variables => {
      setFailure(({ count }) => ({ count, error: null }));
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<AlertsHere>(
        queryKey,
        alerts => alerts && (preview?.(alerts, variables) ?? alerts)
      );
    },
    onError: error => {
      errorRef.current = error;
      if (error instanceof PushRefusedError) return;
      reportError('Failed to change the weather warnings', error);
    },
    onSettled: async () => {
      // This one still counts.
      if (queryClient.isMutating({ mutationKey }) === 1) {
        await queryClient.invalidateQueries({ queryKey });
      }
      const error = errorRef.current;
      errorRef.current = null;
      if (error) setFailure(({ count }) => ({ count: count + 1, error }));
    }
  });
  return { mutate, isPending, failure };
}

/** Saves a change at once and shows it before the answer. */
export function useSaveAlerts(me: string) {
  return useAlertsMutation<AlertsChange>(me, {
    run: async change => {
      const { settings } = await loadAlerts(me);
      // Null: turned off on another device.
      if (settings) await saveAlerts({ ...settings, ...change(settings) });
    },
    preview: ({ settings, ...alerts }, change) => ({
      ...alerts,
      settings: settings && { ...settings, ...change(settings) }
    })
  });
}

const READER_KEYS = ['language', 'temperatureUnit', 'windUnit', 'timeZone'] as const;
const isSameReader = (one: AlertReaderSettings, two: AlertReaderSettings) =>
  READER_KEYS.every(key => one[key] === two[key]);

/**
 * Keeps what the server writes with up to date: the language, the units, the time zone and the names
 * of the cities may have changed since the last visit. `save` is shared with whoever shows its
 * failure: after one, nothing is tried again.
 */
export function useSyncAlerts(
  me: string,
  canEdit: boolean,
  { mutate: sync, failure }: ReturnType<typeof useSaveAlerts>
): void {
  const { data: alerts } = useAlerts(me);
  const reader = useAlertReader();
  const settings = alerts?.settings ?? null;
  const hasSaveFailed = failure.error !== null;

  const isOutdated = canEdit && settings !== null && !isSameReader(settings, reader);
  const { language, temperatureUnit, windUnit, timeZone } = reader;
  useEffect(() => {
    if (isOutdated && !hasSaveFailed) {
      sync(() => ({ language, temperatureUnit, windUnit, timeZone }));
    }
  }, [isOutdated, hasSaveFailed, sync, language, temperatureUnit, windUnit, timeZone]);

  // The names of the cities go into the warnings, so they follow the language as well.
  const cities = (canEdit && settings?.places) || [];
  const names = useCityNames(cities.map(city => city.id));
  // A string, so that the effect runs only when a name differs.
  const renamed = JSON.stringify(
    cities.flatMap(({ id, name }) => {
      const current = names?.[id];
      return current && current !== name ? [[id, current]] : [];
    })
  );
  useEffect(() => {
    const newNames = new Map(JSON.parse(renamed) as [number, string][]);
    if (newNames.size === 0 || hasSaveFailed) return;
    sync(({ places }) => ({
      places: places.map(place => ({ ...place, name: newNames.get(place.id) ?? place.name }))
    }));
  }, [renamed, hasSaveFailed, sync]);
}

async function connectThisBrowser(me: string): Promise<void> {
  const device = await subscribeToPush();
  await addPushDevice(device);
  rememberPush(me, device.endpoint);
}

/** Turns the warnings on with these settings. */
export function useTurnOnAlerts(me: string) {
  return useAlertsMutation<AlertSettings>(me, {
    run: async settings => {
      const device = await subscribeToPush();
      await saveAlerts(settings);
      await addPushDevice(device);
      rememberPush(me, device.endpoint);
    }
  });
}

/** Adds this browser to the ones that get the warnings. */
export function useConnectAlerts(me: string) {
  return useAlertsMutation<undefined>(me, { run: () => connectThisBrowser(me) });
}

/** To see that the warnings reach this browser, without waiting for a storm. */
export function useTestAlert(me: string) {
  const language = useLanguage();
  const queryClient = useQueryClient();
  return useMutation({
    // Offline it fails at once. By default it would wait, and the notification would come much later.
    networkMode: 'always',
    mutationFn: async () => {
      const device = await currentPushDevice();
      if (!device) throw new AlertsError(404, 'This browser gets no warnings');
      try {
        await sendTestAlert(device, language);
      } catch (error) {
        // The push service doesn't know this address any more: only a new one helps.
        if (error instanceof AlertsError && error.status === 410) {
          await removePushDevice(device.endpoint);
          await unsubscribeFromPush();
        }
        throw error;
      }
    },
    onError: async error => {
      reportError('Failed to send a test notification', error);
      // The card then offers to turn the warnings on here again.
      if (error instanceof AlertsError && [404, 410].includes(error.status)) {
        await queryClient.invalidateQueries({ queryKey: alertsKey(me) });
      }
    }
  });
}

export function useTurnOffAlerts(me: string) {
  return useAlertsMutation<undefined>(me, {
    run: async () => {
      await turnOffAlerts(me);
      await unsubscribeFromPush();
    },
    preview: alerts => ({ ...alerts, settings: null })
  });
}

/**
 * Browsers give a subscription a new address now and then, and warnings to the old one are lost. So
 * the app tells the new one when it opens. Warnings left by someone else who used this browser stop.
 */
export function useKeepPushAddress(me: string | null): void {
  useEffect(() => {
    if (me === null) return;
    const update = async () => {
      if (isPushOfAnother(me)) {
        await unsubscribeFromPush();
        return;
      }
      if (!(await hasPushMoved())) return;
      try {
        await connectThisBrowser(me);
      } catch (error) {
        // Turned off on another device: nothing to keep.
        if (error instanceof AlertsError && error.status === 409) await unsubscribeFromPush();
        else throw error;
      }
    };
    update().catch((error: unknown) => reportError('Failed to renew the push address', error));
  }, [me]);
}
