import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { Language } from '../../i18n';

/** The base map: free, without a key or cookies. Allowed in the CSP. */
export const BASE_MAP_ORIGIN = 'https://tiles.openfreemap.org';

/** Rain goes under this layer, so that borders and names stay readable. */
export const FIRST_LAYER_ABOVE_RAIN = 'borders';

/** Theme colors, as `rgb()`: WebGL can't read CSS variables. */
export interface MapColors {
  land: string;
  water: string;
  line: string;
  text: string;
  halo: string;
  place: string;
  placeRing: string;
}

const TOKENS: Record<keyof MapColors, string> = {
  land: '--sky-map-land',
  water: '--sky-map-water',
  line: '--sky-border-strong',
  text: '--sky-text-secondary',
  halo: '--sky-card',
  place: '--sky-sun',
  placeRing: '--sky-card'
};

/** Colors of the theme the element is shown in. */
export function readMapColors(element: HTMLElement): MapColors {
  const probe = document.createElement('span');
  probe.hidden = true;
  element.append(probe);
  const colors = Object.fromEntries(
    Object.entries(TOKENS).map(([name, token]) => {
      probe.style.color = `var(${token})`;
      return [name, getComputedStyle(probe).color];
    })
  );
  probe.remove();
  return colors as unknown as MapColors;
}

interface MapStyleOptions {
  colors: MapColors;
  language: Language;
  place: { latitude: number; longitude: number };
}

/** A quiet map: water, borders, countries and cities. */
export function mapStyle({ colors, language, place }: MapStyleOptions): StyleSpecification {
  const names = (
    id: string,
    font: 'Regular' | 'Bold',
    filter: ['==' | '!=', string, string | number][],
    sizes: [zoom: number, size: number, zoom: number, size: number],
    zooms: { minzoom?: number; maxzoom?: number } = {}
  ): LayerSpecification => ({
    id,
    type: 'symbol',
    source: 'base',
    'source-layer': 'place',
    filter: ['all', ...filter.map(([test, key, value]) => [test, ['get', key], value])] as never,
    ...zooms,
    layout: {
      'text-field': ['coalesce', ['get', `name:${language}`], ['get', 'name']],
      'text-font': [`Noto Sans ${font}`],
      'text-size': ['interpolate', ['linear'], ['zoom'], ...sizes],
      'text-max-width': 8,
      // Above the point, where the dot of the place doesn't cover it.
      ...(id === 'countries' ? {} : { 'text-anchor': 'bottom', 'text-offset': [0, -0.7] })
    },
    paint: {
      'text-color': colors.text,
      'text-halo-color': colors.halo,
      'text-halo-width': 1.5
    }
  });

  return {
    version: 8,
    glyphs: `${BASE_MAP_ORIGIN}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      base: { type: 'vector', url: `${BASE_MAP_ORIGIN}/planet` },
      place: {
        type: 'geojson',
        data: { type: 'Point', coordinates: [place.longitude, place.latitude] }
      }
    },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': colors.land } },
      {
        id: 'water',
        type: 'fill',
        source: 'base',
        'source-layer': 'water',
        paint: { 'fill-color': colors.water }
      },
      {
        id: FIRST_LAYER_ABOVE_RAIN,
        type: 'line',
        source: 'base',
        'source-layer': 'boundary',
        // Disputed borders are left out: a weather map doesn't take sides.
        filter: [
          'all',
          ['==', ['get', 'admin_level'], 2],
          ['!=', ['get', 'maritime'], 1],
          ['!=', ['get', 'disputed'], 1],
          ['!', ['has', 'claimed_by']]
        ],
        paint: { 'line-color': colors.line, 'line-width': 1 }
      },
      names('towns', 'Regular', [['==', 'class', 'town']], [6, 11, 10, 14], { minzoom: 6 }),
      names(
        'cities',
        'Regular',
        [
          ['==', 'class', 'city'],
          ['!=', 'capital', 2]
        ],
        [4, 11, 8, 15]
      ),
      names(
        'capitals',
        'Bold',
        [
          ['==', 'class', 'city'],
          ['==', 'capital', 2]
        ],
        [4, 12, 8, 16]
      ),
      names('countries', 'Bold', [['==', 'class', 'country']], [3, 11, 6, 16], { maxzoom: 7 }),
      {
        id: 'place',
        type: 'circle',
        source: 'place',
        paint: {
          'circle-radius': 7,
          'circle-color': colors.place,
          'circle-stroke-width': 3,
          'circle-stroke-color': colors.placeRing
        }
      }
    ]
  };
}
