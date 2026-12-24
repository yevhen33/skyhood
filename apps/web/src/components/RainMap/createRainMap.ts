import { Map as MapLibre, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Language } from '../../i18n';
import { FIRST_LAYER_ABOVE_RAIN, mapStyle, readMapColors } from './mapStyle';

setWorkerUrl(workerUrl);

/** Tiles exist only for this zoom; the map enlarges them when it is closer. */
const RAIN_ZOOM = 3;
const MAX_ZOOM = 8;
const RAIN_OPACITY = 0.85;
/** Hours loaded ahead of the shown one, so that playing doesn't wait. */
const AHEAD = 2;

/** `hour` is a UTC hour such as "2026-12-24T14". */
export function rainTilesUrl(run: string, hour: string): string {
  // The braces are filled in by MapLibre; the order is the only one the function accepts.
  return `${location.origin}/api/rain-tile?run=${run}&hour=${hour}&x={x}&y={y}`;
}

export interface RainMapOptions {
  container: HTMLElement;
  place: { latitude: number; longitude: number };
  language: Language;
  /** The map's name for screen readers. */
  label: string;
  zoom: number;
  isInteractive: boolean;
  run: string;
  hours: string[];
  /** The hour is on the map now. */
  onShown: (index: number) => void;
  /** Rain couldn't be loaded for an hour on the map. */
  onError: () => void;
}

export interface RainMapHandle {
  /** The hour before stays on the map until this one has loaded: no rain would be a wrong forecast. */
  show: (index: number) => void;
  /** Asks for the hours that failed once more. */
  retry: () => void;
  remove: () => void;
}

const layerId = (index: number) => `rain-${index}`;

/** Throws where WebGL is off. */
export function createRainMap({
  container,
  place,
  language,
  label,
  zoom,
  isInteractive,
  run,
  hours,
  onShown,
  onError
}: RainMapOptions): RainMapHandle {
  const map = new MapLibre({
    container,
    style: mapStyle({ colors: readMapColors(container), language, place }),
    center: [place.longitude, place.latitude],
    zoom,
    minZoom: RAIN_ZOOM,
    maxZoom: MAX_ZOOM,
    interactive: isInteractive,
    // Weather needs no perspective, and north stays up.
    dragRotate: false,
    pitchWithRotate: false,
    maxPitch: 0,
    // The attribution is ours: the control would take a third of a small map.
    attributionControl: false,
    locale: { 'Map.Title': label }
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();

  // A still map never moves on to the next hour.
  const ahead = isInteractive ? AHEAD : 0;
  let isReady = false;
  let wanted = 0;
  let shown: number | undefined;
  const loaded = new Set<number>();
  const failed = new Set<number>();

  const add = (index: number) => {
    const id = layerId(index);
    const hour = hours[index];
    if (hour === undefined || map.getSource(id)) return;
    map.addSource(id, {
      type: 'raster',
      tiles: [rainTilesUrl(run, hour)],
      tileSize: 512,
      minzoom: RAIN_ZOOM,
      maxzoom: RAIN_ZOOM
    });
    map.addLayer(
      {
        id,
        type: 'raster',
        source: id,
        // Transparent, not hidden: a hidden layer doesn't load.
        paint: { 'raster-opacity': 0, 'raster-fade-duration': 0 }
      },
      FIRST_LAYER_ABOVE_RAIN
    );
    map.setPaintProperty(id, 'raster-opacity-transition', { duration: 0 });
  };

  const drop = (index: number) => {
    const id = layerId(index);
    if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource(id)) map.removeSource(id);
    loaded.delete(index);
    failed.delete(index);
  };

  const update = () => {
    if (!isReady) return;
    for (let index = wanted; index <= wanted + ahead; index++) add(index);
    if (!loaded.has(wanted) || shown === wanted) return;
    if (shown !== undefined && map.getLayer(layerId(shown))) {
      map.setPaintProperty(layerId(shown), 'raster-opacity', 0);
    }
    map.setPaintProperty(layerId(wanted), 'raster-opacity', RAIN_OPACITY);
    shown = wanted;
    // The tiles stay in the browser's cache, so going back is quick.
    hours.forEach((_, index) => {
      if (index < wanted - 1 || index > wanted + ahead) drop(index);
    });
    onShown(shown);
    if (failed.has(shown)) onError();
  };

  const indexOf = (sourceId: string | undefined) =>
    sourceId?.startsWith('rain-') ? Number(sourceId.slice('rain-'.length)) : undefined;

  map.once('style.load', () => {
    isReady = true;
    update();
  });
  map.on('sourcedata', event => {
    const index = indexOf(event.sourceId);
    // Without a tile it's only the description of the source.
    if (index === undefined || !event.tile || !event.isSourceLoaded) return;
    loaded.add(index);
    update();
  });
  map.on('idle', () => {
    // Everything on the map has loaded or failed.
    hours.forEach((_, index) => {
      if (map.getSource(layerId(index))) loaded.add(index);
    });
    update();
  });
  map.on('error', event => {
    const index = indexOf('sourceId' in event ? String(event.sourceId) : undefined);
    if (index === undefined) return;
    failed.add(index);
    if (index === shown) onError();
  });

  return {
    show: index => {
      wanted = index;
      update();
    },
    retry: () => {
      for (const index of [...failed]) {
        if (index === shown) shown = undefined;
        drop(index);
      }
      update();
    },
    remove: () => map.remove()
  };
}
