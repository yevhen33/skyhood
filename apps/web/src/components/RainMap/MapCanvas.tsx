import { useEffect, useEffectEvent, useRef, type ReactElement } from 'react';
import { classNames } from '@skyhood/ui';
import type { Place } from '../../api/types';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useLanguage } from '../../i18n';
import type { RainMapResponse } from '../../lib/rainMapSchema';
import { resolveTheme, useThemeStore } from '../../store/themeStore';
import { createRainMap, type RainMapHandle } from './createRainMap';

const ZOOM = 4.4;

interface MapCanvasProps {
  place: Pick<Place, 'latitude' | 'longitude'>;
  rain: RainMapResponse;
  /** Which of the hours to show. */
  index: number;
  /** For screen readers. */
  label: string;
  isInteractive?: boolean;
  onShown?: (index: number) => void;
  onError?: () => void;
  /** Changing it loads the failed hours again. */
  attempt?: number;
  className?: string;
}

/** The map itself, without controls. */
export function MapCanvas({
  place: { latitude, longitude },
  rain,
  index,
  label,
  isInteractive = false,
  onShown,
  onError,
  attempt = 0,
  className
}: MapCanvasProps): ReactElement {
  const language = useLanguage();
  const theme = resolveTheme(
    useThemeStore(state => state.mode),
    useMediaQuery('(prefers-color-scheme: dark)')
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<RainMapHandle>(null);
  const handleShown = useEffectEvent((shown: number) => onShown?.(shown));
  const handleError = useEffectEvent(() => onError?.());
  const showIndex = useEffectEvent(() => mapRef.current?.show(index));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const map = createRainMap({
      container,
      place: { latitude, longitude },
      language,
      label,
      zoom: ZOOM,
      isInteractive,
      run: rain.run,
      hours: rain.hours,
      onShown: handleShown,
      onError: handleError
    });
    mapRef.current = map;
    showIndex();
    return () => {
      mapRef.current = null;
      map.remove();
    };
    // The colors are read when the map is made, so another theme needs a new one.
  }, [latitude, longitude, language, label, isInteractive, rain, theme]);

  useEffect(() => mapRef.current?.show(index), [index]);
  useEffect(() => {
    if (attempt > 0) mapRef.current?.retry();
  }, [attempt]);

  return (
    <div
      ref={containerRef}
      // A still map is a picture; its card tells what it shows.
      inert={!isInteractive}
      className={classNames('size-full', className)}
    />
  );
}
