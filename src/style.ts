import type {
  StyleSpecification,
  LayerSpecification,
  ExpressionSpecification,
} from 'maplibre-gl'
import { routes } from './transit'

const names: [string, number, number, number][] = [
  ['Saddar', 67.022, 24.854, 1],
  ['Clifton', 67.011, 24.817, 1],
  ['Gulshan-e-Iqbal', 67.094, 24.926, 1],
  ['DHA', 67.071, 24.804, 1],
  ['Nazimabad', 67.013, 24.913, 1],
  ['Lyari', 66.988, 24.873, 1],
  ['PECHS', 67.063, 24.871, 1],
  ['Karachi Port', 66.963, 24.834, 1],
  ['Malir', 67.19, 24.892, 1],
  ['Korangi', 67.133, 24.837, 1],
  ['Federal B Area', 67.056, 24.936, 1],
  ['North Karachi', 67.063, 24.978, 1],
  ['Orangi Town', 66.976, 24.943, 1],
  ['Shah Faisal', 67.15, 24.876, 1],
  ['Mazar-e-Quaid', 67.0401, 24.8754, 2],
  ['Numaish', 67.034, 24.871, 2],
  ['Karachi Zoo', 67.023, 24.878, 2],
  ['National Stadium', 67.081, 24.896, 2],
  ['Boat Basin', 67.021, 24.829, 2],
  ['Karsaz', 67.1, 24.882, 2],
  ['Jinnah Airport', 67.163, 24.9, 2],
  ['Mohatta Palace', 67.033, 24.814, 2],
  ['Garden', 67.011, 24.886, 2],
  ['NIPA', 67.09, 24.917, 2],
  ['Sea View', 67.045, 24.79, 2],
  ['Bahadurabad', 67.065, 24.882, 2],
  ['Manora', 66.974, 24.801, 2],
  ['Kemari', 66.98, 24.84, 2],
  ['Arabian Sea', 66.997, 24.78, 3],
]
const collection = (features: unknown[]) =>
  ({
    type: 'FeatureCollection',
    features,
  }) as import('geojson').FeatureCollection
const point = (coordinates: number[], properties: object) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates },
  properties,
})
const stops = routes.flatMap((r) =>
  r.stops.map((s) =>
    point(s.coord, { name: s.name, id: r.id, color: r.color }),
  ),
)
const lines = routes.map((r) => ({
  type: 'Feature',
  geometry: { type: 'LineString', coordinates: r.coords },
  properties: { id: r.id, color: r.color },
}))
const zoom = (a: number, b: number, c: number) => [
  'interpolate',
  ['exponential', 1.35],
  ['zoom'],
  10,
  a,
  12,
  b,
  16,
  c,
]
export function style(light: boolean): StyleSpecification {
  const tone = (dark: string, day: string) => (light ? day : dark)
  const ink = tone('#0b0f16', '#ffffff')
  const layer = (name: string) => ({ source: 'city', 'source-layer': name })
  const roads = (
    id: string,
    classes: string[],
    color: string,
    width: unknown,
  ) => ({
    id,
    type: 'line',
    ...layer('transportation'),
    filter: ['in', 'class', ...classes],
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': color, 'line-width': width },
  })
  const labelPaint = (color: string) => ({
    'text-color': color,
    'text-halo-color': ink,
    'text-halo-width': 1.8,
  })
  const layers: unknown[] = [
    { id: 'base', type: 'background', paint: { 'background-color': ink } },
    {
      id: 'park',
      type: 'fill',
      ...layer('park'),
      paint: { 'fill-color': tone('#0f1622', '#f1f3f7') },
    },
    {
      id: 'cover',
      type: 'fill',
      ...layer('landcover'),
      paint: { 'fill-color': tone('#0f1622', '#f1f3f7') },
    },
    {
      id: 'water',
      type: 'fill',
      ...layer('water'),
      paint: { 'fill-color': tone('#102440', '#dbe2ee') },
    },
    roads(
      'lanes',
      ['service', 'track', 'path', 'minor'],
      tone('#1a2231', '#e9ecf2'),
      zoom(0.45, 1.25, 5),
    ),
    roads(
      'streets',
      ['tertiary', 'secondary'],
      tone('#232d3f', '#dfe3eb'),
      zoom(0.8, 2, 8),
    ),
    roads(
      'arteries',
      ['primary', 'motorway', 'trunk'],
      tone('#323e55', '#cfd5e1'),
      zoom(1, 3, 12),
    ),
    {
      id: 'roads',
      type: 'symbol',
      ...layer('transportation_name'),
      minzoom: 11.5,
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 430,
        'text-field': [
          'coalesce',
          ['get', 'name:en'],
          ['get', 'name:latin'],
          '',
        ],
        'text-font': ['Regular'],
        'text-size': 11,
      },
      paint: labelPaint(tone('#7d90ab', '#637388')),
    },
    ...['glow', 'line', 'hit'].map((id, i) => ({
      id,
      type: 'line',
      source: 'routes',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-width': [8, 4, 24][i],
        'line-blur': 0,
        'line-color': i === 0 ? ink : ['match', ['get', 'id'], 'W-11', tone('#faf9f6', '#102440'), 'G-7', tone('#9db0d6', '#3d5c94'), tone('#6b82a8', '#7286ad')],
        'line-opacity': [1, 1, 0][i],
        'line-opacity-transition': { duration: 240 },
      },
    })),
    {
      id: 'stops',
      source: 'stops',
      type: 'circle',
      paint: {
        'circle-radius': zoom(2, 4, 6),
        'circle-stroke-width': 2.4,
        'circle-color': tone('#0b0f16', '#ffffff'),
        'circle-stroke-color': ['match', ['get', 'id'], 'W-11', tone('#faf9f6', '#102440'), 'G-7', tone('#9db0d6', '#3d5c94'), tone('#6b82a8', '#7286ad')],
      },
    },
    {
      id: 'stopNames',
      source: 'stops',
      type: 'symbol',
      layout: {
        'text-font': ['Bold'],
        'text-field': ['get', 'name'],
        'text-size': 12,
        'text-anchor': 'top',
        'text-offset': [0, 0.9],
      },
      paint: labelPaint(tone('#faf9f6', '#102440')),
    },
    ...[3, 2, 1].map((n) => ({
      id: 'labels' + n,
      type: 'symbol',
      source: 'names',
      minzoom: n === 2 ? 11 : 9,
      filter: ['==', 'rank', n],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': [n === 1 ? 'Bold' : 'Regular'],
        'text-size': n === 1 ? 13 : 12,
        'text-transform': n === 2 ? 'none' : 'uppercase',
        'text-letter-spacing': n === 2 ? 0.01 : 0.13,
        'text-padding': 8,
      },
      paint: labelPaint(
        tone(n === 1 ? '#aabbd0' : n === 2 ? '#8c9cb3' : '#55799f', '#536179'),
      ),
    })),
  ]
  const city: import('maplibre-gl').VectorSourceSpecification = {
    type: 'vector',
    tiles: [location.origin + '/geo/{z}-{x}-{y}.pbf'],
    minzoom: 9,
    maxzoom: 12,
    bounds: [66.89, 24.75, 67.22, 25.04],
    attribution:
      '<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }
  return {
    version: 8,
    glyphs: location.origin + '/geo/{fontstack}.pbf?range={range}',
    sources: {
      city,
      routes: { type: 'geojson', data: collection(lines) },
      stops: { type: 'geojson', data: collection(stops) },
      names: {
        type: 'geojson',
        data: collection(
          names.map(([name, x, y, rank]) => point([x, y], { name, rank })),
        ),
      },
    },
    layers: layers as LayerSpecification[],
  } as StyleSpecification
}
export function emphasis(
  id: string,
  value: number,
): ExpressionSpecification | number {
  return id ? ['case', ['==', ['get', 'id'], id], value, value * 0.18] : value
}
