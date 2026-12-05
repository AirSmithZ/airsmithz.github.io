import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import maplibregl, {
  type FilterSpecification,
  type GeoJSONSource,
  type Map as MapLibreMap,
  type MapGeoJSONFeature,
  type SymbolLayerSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { DayPlan, PartySize, TripEdge } from '../types';
import { nodeFace } from '../types';
import { accuracyRing, buildMapModel, emptyCollection } from '../trip';
import darkSky from '../data/nzDarkSky.json';
import skyWatch from '../data/skyWatch.json';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

function ToolIcon({ name }: { name: 'locate' | 'in' | 'out' | 'fit' | 'fold' | 'unfold' | 'sky' }) {
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      {name === 'locate' ? (
        <>
          <circle cx="9" cy="9" r="2.5" {...stroke} />
          <path d="M9 1.75v2.25M9 13.75v2.5M1.75 9h2.25M14 9h2.25" {...stroke} />
        </>
      ) : null}
      {name === 'in' ? <path d="M9 4.25v9.5M4.25 9h9.5" {...stroke} /> : null}
      {name === 'out' ? <path d="M4.25 9h9.5" {...stroke} /> : null}
      {name === 'fit' ? <path d="M3.5 6.5V3.5H6.5M11.5 3.5h3v3M14.5 11.5v3h-3M6.5 14.5h-3v-3" {...stroke} /> : null}
      {name === 'fold' ? <path d="M7 4.25 11.75 9 7 13.75" {...stroke} /> : null}
      {name === 'unfold' ? <path d="M11 4.25 6.25 9 11 13.75" {...stroke} /> : null}
      {name === 'sky' ? <path d="M10.4 2.7a5.1 5.1 0 1 0 4.7 8.2 4 4 0 1 1-4.7-8.2Z" {...stroke} /> : null}
    </svg>
  );
}

const LABEL_FONT = ['Noto Sans Regular'];

const LINE_LABEL_FILTER: FilterSpecification = [
  'any',
  ['>=', ['get', 'meters'], 30000],
  ['all', ['>=', ['zoom'], 7], ['>=', ['get', 'meters'], 5000]],
  ['all', ['>=', ['zoom'], 11], ['>=', ['get', 'meters'], 250]],
  ['>=', ['zoom'], 14],
];

interface MapLeg {
  id: string;
  source: 'lines-main' | 'lines-alt';
  fromName: string;
  toName: string;
  caption: string;
  detail: string;
  ink: string;
}

function readLeg(feature: MapGeoJSONFeature): MapLeg | null {
  const props = feature.properties;
  if (!props || typeof props.id !== 'string') return null;
  const caption = typeof props.caption === 'string' ? props.caption : '';
  const detail = typeof props.detail === 'string' ? props.detail : caption;
  return {
    id: props.id,
    source: feature.source === 'lines-alt' ? 'lines-alt' : 'lines-main',
    fromName: typeof props.fromName === 'string' ? props.fromName : '',
    toName: typeof props.toName === 'string' ? props.toName : '',
    caption,
    detail,
    ink: typeof props.ink === 'string' ? props.ink : '#4a9eff',
  };
}

const RASTER_STYLE = {
  version: 8 as const,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    basemap: {
      type: 'raster' as const,
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles © Esri',
    },
  },
  layers: [{ id: 'basemap', type: 'raster' as const, source: 'basemap' }],
};

interface TripMapProps {
  active: boolean;
  days: DayPlan[];
  /** 单日地图也要能接到前一天的站。不传就只用 days。 */
  atlas?: DayPlan[];
  crossEdges: TripEdge[];
  includeCross: boolean;
  selectedId: string | null;
  party: PartySize;
  onSelect: (id: string) => void;
}

interface SkyHit {
  id: string;
  name: string;
  kind: string;
  kindZh: string;
  year: number;
  km2: number;
  approx: boolean;
  local: boolean;
  note: string;
  source: string;
}

const SKY_INK: Record<string, string> = {
  reserve: '#7c6cff',
  sanctuary: '#38bdf8',
  park: '#34d399',
  community: '#fbbf24',
  core: '#f5f3ff',
  galaxy: '#9eb6ff',
  aurora: '#5eead4',
};

function skyFromProps(props: {
  id: string;
  name: string;
  kind: string;
  kind_zh: string;
  year: number;
  km2: number;
  approx: number;
  local?: number;
  note: string;
  source: string;
}): SkyHit {
  return {
    id: props.id,
    name: props.name,
    kind: props.kind,
    kindZh: props.kind_zh,
    year: props.year,
    km2: props.km2,
    approx: props.approx === 1,
    local: props.local === 1,
    note: props.note,
    source: props.source,
  };
}

function readSky(feature: MapGeoJSONFeature): SkyHit | null {
  const props = feature.properties;
  if (!props || typeof props.id !== 'string' || typeof props.name !== 'string') return null;
  return skyFromProps({
    id: props.id,
    name: props.name,
    kind: typeof props.kind === 'string' ? props.kind : '',
    kind_zh: typeof props.kind_zh === 'string' ? props.kind_zh : '',
    year: Number(props.year),
    km2: Number(props.km2),
    approx: Number(props.approx),
    local: Number(props.local),
    note: typeof props.note === 'string' ? props.note : '',
    source: typeof props.source === 'string' ? props.source : '',
  });
}

function extendCoords(bounds: maplibregl.LngLatBounds, coords: unknown) {
  if (!Array.isArray(coords)) return;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    bounds.extend([coords[0] as number, coords[1] as number]);
    return;
  }
  for (const child of coords) extendCoords(bounds, child);
}

const PAIR_GIBBSTON_NOTE =
  '3 月 1 日 22:20 到 00:00 看南天亮带，大约 1 小时 40 分。人留在公路上。朝南的山大约 20°。银心这晚没有无月窗口。开车来，看完开回松木。';

function watchFor(party: PartySize) {
  if (party !== 2) return skyWatch;
  return {
    ...skyWatch,
    features: skyWatch.features
      .filter((feature) => feature.properties.id === 'gibbston-watch')
      .map((feature) => ({
        ...feature,
        properties: { ...feature.properties, note: PAIR_GIBBSTON_NOTE },
      })),
  };
}

function parksFor(party: PartySize) {
  if (party !== 2) return darkSky;
  return {
    ...darkSky,
    features: darkSky.features.filter((feature) => feature.properties.id === 'gibbston'),
  };
}

function extendSky(bounds: maplibregl.LngLatBounds, features: typeof darkSky.features, id?: string) {
  for (const feature of features) {
    if (id && feature.properties.id !== id) continue;
    extendCoords(bounds, feature.geometry.coordinates);
  }
}

function extendWatch(bounds: maplibregl.LngLatBounds, features: typeof skyWatch.features, id?: string) {
  for (const feature of features) {
    if (id && feature.properties.id !== id) continue;
    extendCoords(bounds, feature.geometry.coordinates);
  }
}

interface Fix {
  lng: number;
  lat: number;
  accuracy: number;
}

export function TripMap({ active, days, atlas, crossEdges, includeCross, selectedId, party, onSelect }: TripMapProps) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const onSelectRef = useRef(onSelect);
  const watchRef = useRef<number | null>(null);
  const userMarker = useRef<maplibregl.Marker | null>(null);
  const flew = useRef(false);
  const [ready, setReady] = useState(false);
  const [styleError, setStyleError] = useState(false);
  const [locState, setLocState] = useState<'off' | 'wait' | 'on' | 'denied' | 'error'>('off');
  const [locNote, setLocNote] = useState('');
  const [fix, setFix] = useState<Fix | null>(null);
  const [toolsOpen, setToolsOpen] = useState(true);
  const [leg, setLeg] = useState<MapLeg | null>(null);
  const [skyOn, setSkyOn] = useState(true);
  const [skyList, setSkyList] = useState(false);
  const [sky, setSky] = useState<SkyHit | null>(null);
  const onLegRef = useRef<(next: MapLeg | null) => void>(() => {});
  const onSkyRef = useRef<(next: SkyHit | null) => void>(() => {});
  const legShown = useRef<MapLeg | null>(null);
  const secure = typeof window !== 'undefined' && window.isSecureContext;

  onSelectRef.current = onSelect;
  onLegRef.current = setLeg;
  onSkyRef.current = setSky;

  const partyRef = useRef(party);
  partyRef.current = party;
  const parks = useMemo(() => parksFor(party), [party]);
  const watches = useMemo(() => watchFor(party), [party]);
  const model = useMemo(
    () => buildMapModel(days, crossEdges, includeCross, selectedId, (node) => nodeFace(node).color, atlas ?? days),
    [days, atlas, crossEdges, includeCross, selectedId],
  );

  const fitKey = days.map((day) => day.day_index).join(',');
  const boundsKey = model.located.map((point) => `${point.lng.toFixed(5)},${point.lat.toFixed(5)}`).join(';');

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    container.style.position = 'absolute';
    container.style.inset = '0';
    container.style.width = 'auto';
    container.style.height = 'auto';
    let dead = false;
    let usedFallback = false;
    const map = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: [145.5, -37.8],
      zoom: 3.2,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      fadeDuration: 0,
      maxPitch: 0,
    });
    mapRef.current = map;

    const mountLayers = () => {
      if (dead || map.getSource('nodes')) return;
      map.addSource('dark-sky', { type: 'geojson', data: parksFor(partyRef.current), promoteId: 'id' });
      map.addLayer({
        id: 'dark-fill',
        type: 'fill',
        source: 'dark-sky',
        paint: {
          'fill-color': [
            'match',
            ['get', 'kind'],
            'reserve',
            '#7c6cff',
            'sanctuary',
            '#38bdf8',
            'park',
            '#34d399',
            'community',
            '#fbbf24',
            'core',
            '#f5f3ff',
            '#7c6cff',
          ],
          'fill-opacity': ['match', ['get', 'kind'], 'core', 0.1, 'community', 0.34, 0.24],
        },
      });
      map.addLayer({
        id: 'dark-line',
        type: 'line',
        source: 'dark-sky',
        filter: ['!=', ['get', 'dash'], 1],
        paint: {
          'line-color': [
            'match',
            ['get', 'kind'],
            'reserve',
            '#c4b5fd',
            'sanctuary',
            '#7dd3fc',
            'park',
            '#6ee7b7',
            '#c4b5fd',
          ],
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.4, 8, 2.2, 12, 3],
          'line-opacity': 0.95,
        },
      });
      map.addLayer({
        id: 'dark-dash',
        type: 'line',
        source: 'dark-sky',
        filter: ['==', ['get', 'dash'], 1],
        paint: {
          'line-color': ['match', ['get', 'kind'], 'community', '#fbbf24', '#f5f3ff'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.2, 8, 1.8, 12, 2.4],
          'line-dasharray': [1.4, 1.1],
          'line-opacity': 0.95,
        },
      });
      map.addLayer({
        id: 'dark-label',
        type: 'symbol',
        source: 'dark-sky',
        layout: {
          'text-field': [
            'step',
            ['zoom'],
            ['case', ['==', ['get', 'kind'], 'reserve'], ['get', 'name'], ''],
            5.2,
            ['case', ['in', ['get', 'kind'], ['literal', ['reserve', 'sanctuary']]], ['get', 'name'], ''],
            7.2,
            ['case', ['==', ['get', 'kind'], 'community'], '', ['get', 'name']],
            9,
            ['get', 'name'],
          ],
          'text-font': LABEL_FONT,
          'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 13, 12, 14],
          'text-max-width': 10,
          'text-padding': 4,
          'text-allow-overlap': false,
          'text-optional': true,
        },
        paint: {
          'text-color': '#f4f1ff',
          'text-halo-color': 'rgba(12, 10, 28, 0.92)',
          'text-halo-width': 1.3,
        },
      });
      map.addSource('sky-watch', { type: 'geojson', data: watchFor(partyRef.current), promoteId: 'id' });
      map.addLayer({
        id: 'watch-fill',
        type: 'fill',
        source: 'sky-watch',
        paint: {
          'fill-color': ['match', ['get', 'kind'], 'aurora', '#5eead4', '#9eb6ff'],
          'fill-opacity': 0.38,
        },
      });
      map.addLayer({
        id: 'watch-line',
        type: 'line',
        source: 'sky-watch',
        paint: {
          'line-color': ['match', ['get', 'kind'], 'aurora', '#99f6e4', '#dbe4ff'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.6, 12, 2.6],
          'line-dasharray': [1.2, 0.8],
        },
      });
      map.addLayer({
        id: 'watch-label',
        type: 'symbol',
        source: 'sky-watch',
        layout: {
          'text-field': ['concat', ['get', 'name'], '\n', ['get', 'kind_zh']],
          'text-font': LABEL_FONT,
          'text-size': ['interpolate', ['linear'], ['zoom'], 9, 13, 13, 15],
          'text-max-width': 14,
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#f8fafc',
          'text-halo-color': 'rgba(7, 11, 16, 0.92)',
          'text-halo-width': 1.4,
        },
      });
      map.addSource('lines-main', { type: 'geojson', data: emptyCollection(), promoteId: 'id' });
      map.addSource('lines-alt', { type: 'geojson', data: emptyCollection(), promoteId: 'id' });
      map.addLayer({
        id: 'lines-main',
        type: 'line',
        source: 'lines-main',
        paint: {
          'line-color': ['coalesce', ['get', 'ink'], '#4a9eff'],
          'line-width': ['case', ['boolean', ['feature-state', 'on'], false], 4.5, 2.4],
          'line-opacity': 0.92,
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      });
      map.addLayer({
        id: 'lines-alt',
        type: 'line',
        source: 'lines-alt',
        paint: {
          'line-color': '#8b9cb0',
          'line-width': ['case', ['boolean', ['feature-state', 'on'], false], 4, 2],
          'line-dasharray': [1.4, 1.2],
          'line-opacity': 0.85,
        },
      });
      map.addLayer({
        id: 'lines-hit-main',
        type: 'line',
        source: 'lines-main',
        paint: { 'line-color': '#000', 'line-width': 16, 'line-opacity': 0.01 },
      });
      map.addLayer({
        id: 'lines-hit-alt',
        type: 'line',
        source: 'lines-alt',
        paint: { 'line-color': '#000', 'line-width': 16, 'line-opacity': 0.01 },
      });
      map.addSource('user-acc', { type: 'geojson', data: emptyCollection() });
      map.addLayer({
        id: 'user-acc',
        type: 'fill',
        source: 'user-acc',
        paint: { 'fill-color': '#4a9eff', 'fill-opacity': 0.18 },
      });
      map.addLayer({
        id: 'user-acc-line',
        type: 'line',
        source: 'user-acc',
        paint: { 'line-color': '#4a9eff', 'line-width': 1 },
      });
      map.addSource('nodes', { type: 'geojson', data: emptyCollection() });
      map.addLayer({
        id: 'nodes',
        type: 'circle',
        source: 'nodes',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 6, 8, 10, 12, 14, 15, 16],
          'circle-color': ['get', 'color'],
          'circle-opacity': ['case', ['==', ['get', 'optional'], 1], 0.5, 0.95],
          'circle-stroke-width': ['case', ['==', ['get', 'selected'], 1], 3, 1.4],
          'circle-stroke-color': '#e8edf4',
        },
      });
      const nodeLabelLayout = {
        'text-field': ['get', 'label'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 3, 11, 8, 13, 13, 14],
        'text-font': LABEL_FONT,
        'text-anchor': ['get', 'anchor'],
        'text-radial-offset': ['case', ['==', ['get', 'fan'], 0], 1.15, 0.85],
        'text-max-width': 10,
        'text-padding': 2,
        'text-allow-overlap': ['step', ['zoom'], false, 7, true],
        'text-ignore-placement': ['step', ['zoom'], false, 11, true],
      } satisfies SymbolLayerSpecification['layout'];
      const nodeLabelPaint = {
        'text-color': '#e8edf4',
        'text-halo-color': 'rgba(12, 18, 25, 0.92)',
        'text-halo-width': 1.2,
      };
      map.addLayer({
        id: 'node-labels',
        type: 'symbol',
        source: 'nodes',
        filter: ['!=', ['get', 'optional'], 1],
        layout: nodeLabelLayout,
        paint: nodeLabelPaint,
      });
      map.addLayer({
        id: 'node-labels-optional',
        type: 'symbol',
        source: 'nodes',
        filter: ['==', ['get', 'optional'], 1],
        minzoom: 11,
        layout: nodeLabelLayout,
        paint: nodeLabelPaint,
      });
      const addLineLabel = (id: string, source: string) => {
        map.addLayer({
          id,
          type: 'symbol',
          source,
          filter: LINE_LABEL_FILTER,
          layout: {
            'symbol-placement': 'line-center',
            'text-field': ['get', 'caption'],
            'text-font': LABEL_FONT,
            'text-size': ['interpolate', ['linear'], ['zoom'], 3, 11, 8, 12, 13, 13],
            'text-keep-upright': true,
            'text-max-angle': 28,
            'text-padding': 6,
            'text-allow-overlap': false,
            'text-optional': true,
          },
          paint: {
            'text-color': ['coalesce', ['get', 'ink'], '#e8edf4'],
            'text-halo-color': 'rgba(7, 11, 16, 0.92)',
            'text-halo-width': 1.5,
          },
        });
      };
      addLineLabel('line-labels-main', 'lines-main');
      addLineLabel('line-labels-alt', 'lines-alt');
      const nodeLayers = ['nodes', 'node-labels', 'node-labels-optional'].filter((id) => map.getLayer(id));
      const lineLayers = [
        'line-labels-main',
        'line-labels-alt',
        'lines-hit-main',
        'lines-hit-alt',
        'lines-main',
        'lines-alt',
      ].filter((id) => map.getLayer(id));
      map.on('click', (event) => {
        const nodeHit = map.queryRenderedFeatures(event.point, { layers: nodeLayers });
        if (nodeHit.length > 0) {
          const id = nodeHit[0].properties?.id;
          if (typeof id === 'string') onSelectRef.current(id);
          onLegRef.current(null);
          onSkyRef.current(null);
          return;
        }
        const lineHit = map.queryRenderedFeatures(event.point, { layers: lineLayers });
        if (lineHit[0]) {
          onLegRef.current(readLeg(lineHit[0]));
          onSkyRef.current(null);
          return;
        }
        const skyLayers = ['watch-fill', 'watch-line', 'dark-fill', 'dark-dash', 'dark-line'].filter((id) => map.getLayer(id));
        const skyHit = skyLayers.length ? map.queryRenderedFeatures(event.point, { layers: skyLayers }) : [];
        onLegRef.current(null);
        onSkyRef.current(skyHit[0] ? readSky(skyHit[0]) : null);
      });
      for (const id of [...nodeLayers, ...lineLayers, 'watch-fill', 'watch-line', 'dark-fill', 'dark-line', 'dark-dash']) {
        map.on('mouseenter', id, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', id, () => {
          map.getCanvas().style.cursor = '';
        });
      }
      map.resize();
      setStyleError(false);
      setReady(true);
    };

    const useRaster = () => {
      if (dead || usedFallback || map.isStyleLoaded()) return;
      usedFallback = true;
      setReady(false);
      map.setStyle(RASTER_STYLE);
    };

    const failTimer = window.setTimeout(useRaster, 6000);
    map.on('style.load', () => {
      if (dead) return;
      window.clearTimeout(failTimer);
      mountLayers();
    });
    map.on('error', (event) => {
      const message = event.error?.message ?? '';
      if (dead || map.getSource('nodes')) return;
      if (!usedFallback && /style|ajax|fetch|sprite|glyph|Failed/i.test(message)) {
        useRaster();
        return;
      }
      if (usedFallback && !map.isStyleLoaded() && /style|ajax|fetch|Failed/i.test(message)) {
        setStyleError(true);
      }
    });
    const observer = new ResizeObserver(() => {
      if (!dead) map.resize();
    });
    observer.observe(container);
    requestAnimationFrame(() => {
      if (!dead) map.resize();
    });
    return () => {
      dead = true;
      window.clearTimeout(failTimer);
      observer.disconnect();
      userMarker.current?.remove();
      userMarker.current = null;
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !active) return;
    const frame = requestAnimationFrame(() => map.resize());
    return () => cancelAnimationFrame(frame);
  }, [active, fitKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const nodes = map.getSource('nodes') as GeoJSONSource | undefined;
    const mainSource = map.getSource('lines-main') as GeoJSONSource | undefined;
    const altSource = map.getSource('lines-alt') as GeoJSONSource | undefined;
    if (!nodes || !mainSource || !altSource) return;
    const main = model.lines.features.filter((feature) => feature.properties.alt !== 1);
    const alt = model.lines.features.filter((feature) => feature.properties.alt === 1);
    nodes.setData(model.points);
    mainSource.setData({ type: 'FeatureCollection', features: main });
    altSource.setData({ type: 'FeatureCollection', features: alt });
    const parksSource = map.getSource('dark-sky') as GeoJSONSource | undefined;
    const watchSource = map.getSource('sky-watch') as GeoJSONSource | undefined;
    parksSource?.setData(parks);
    watchSource?.setData(watches);
  }, [model, ready, parks, watches]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const previous = legShown.current;
    if (previous && map.getSource(previous.source)) {
      map.setFeatureState({ source: previous.source, id: previous.id }, { on: false });
    }
    if (leg && map.getSource(leg.source)) {
      map.setFeatureState({ source: leg.source, id: leg.id }, { on: true });
    }
    legShown.current = leg;
  }, [leg, ready, model]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !active) return;
    if (model.located.length === 0) return;
    const frame = requestAnimationFrame(() => {
      map.resize();
      const bounds = new maplibregl.LngLatBounds();
      for (const point of model.located) bounds.extend([point.lng, point.lat]);
      map.fitBounds(bounds, {
        padding: { top: 56, bottom: 72, left: 72, right: 96 },
        maxZoom: 13,
        duration: 400,
      });
    });
    return () => cancelAnimationFrame(frame);
    // boundsKey 只含坐标。点选节点不重新缩放，避免弹框打开时地图被拽走。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundsKey, ready, active]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const source = map.getSource('user-acc') as GeoJSONSource | undefined;
    if (!fix || !source) {
      source?.setData(emptyCollection());
      userMarker.current?.remove();
      userMarker.current = null;
      return;
    }
    source.setData(accuracyRing(fix.lng, fix.lat, Math.max(fix.accuracy, 12)));
    if (!userMarker.current) {
      const el = document.createElement('div');
      el.className = 'me-dot';
      el.title = '当前位置';
      userMarker.current = new maplibregl.Marker({ element: el }).setLngLat([fix.lng, fix.lat]).addTo(map);
    } else {
      userMarker.current.setLngLat([fix.lng, fix.lat]);
    }
  }, [fix, ready]);

  useEffect(() => {
    return () => {
      if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const visibility = skyOn ? 'visible' : 'none';
    for (const id of ['dark-fill', 'dark-line', 'dark-dash', 'dark-label', 'watch-fill', 'watch-line', 'watch-label']) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visibility);
    }
  }, [skyOn, ready]);

  function fitSky(id?: string) {
    const map = mapRef.current;
    if (!map) return;
    if (!skyOn) setSkyOn(true);
    const bounds = new maplibregl.LngLatBounds();
    const local = !id || watches.features.some((feature) => feature.properties.id === id);
    if (local) extendWatch(bounds, watches.features, id);
    else extendSky(bounds, parks.features, id);
    if (bounds.isEmpty()) return;
    map.fitBounds(bounds, {
      padding: { top: 72, bottom: 88, left: 36, right: 72 },
      maxZoom: id ? 13 : 11,
      duration: 650,
    });
  }

  function fitTrip() {
    const map = mapRef.current;
    if (!map || model.located.length === 0) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const point of model.located) bounds.extend([point.lng, point.lat]);
    map.fitBounds(bounds, { padding: { top: 56, bottom: 72, left: 72, right: 96 }, maxZoom: 13, duration: 500 });
  }

  function stopLocate() {
    if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = null;
    setLocState('off');
    setFix(null);
    setLocNote('');
    flew.current = false;
  }

  function startLocate() {
    if (!secure || !navigator.geolocation) {
      setLocState('error');
      setLocNote('定位需要安全连接。用 https 打开这一页，或在电脑的 localhost 上试。');
      return;
    }
    setLocState('wait');
    setLocNote('正在向系统要位置…');
    flew.current = false;
    watchRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const next = {
          lng: position.coords.longitude,
          lat: position.coords.latitude,
          accuracy: position.coords.accuracy,
        };
        setFix(next);
        setLocState('on');
        setLocNote(
          `${next.lat.toFixed(5)}, ${next.lng.toFixed(5)} · 大约 ±${Math.round(next.accuracy)} 米`,
        );
        const map = mapRef.current;
        if (map && !flew.current) {
          flew.current = true;
          map.flyTo({ center: [next.lng, next.lat], zoom: Math.max(map.getZoom(), 14), essential: true });
        }
      },
      (error) => {
        if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
        watchRef.current = null;
        setFix(null);
        if (error.code === error.PERMISSION_DENIED) {
          setLocState('denied');
          setLocNote('定位被拒绝，地图仍可查看行程。可到 iPhone 设置 → 隐私与安全性 → 定位服务 → Safari 再允许。');
        } else if (error.code === error.TIMEOUT) {
          setLocState('error');
          setLocNote('定位超时，再到室外或窗边试一次。');
        } else {
          setLocState('error');
          setLocNote('没有拿到位置。');
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 },
    );
  }

  const selected = model.located.find((point) => point.id === selectedId);

  return (
    <div className="map-wrap">
      <div ref={host} className="map-host" />
      {selected ? (
        <p className="map-tag" aria-hidden>
          {selected.name}
        </p>
      ) : null}
      {skyOn ? (
        <section className="map-sky" aria-label="附近可看银河或极光的位置">
          <div className="map-sky__bar">
            <button type="button" className="map-sky__title" aria-expanded={skyList} onClick={() => setSkyList((open) => !open)}>
              附近夜空
            </button>
            <button type="button" className="map-sky__go" onClick={() => fitSky()}>
              看附近
            </button>
          </div>
          <div className="map-sky__near">
            {watches.features.map((feature) => (
              <button
                key={feature.properties.id}
                type="button"
                className="map-sky__item"
                onClick={() => {
                  setSky(skyFromProps(feature.properties));
                  setLeg(null);
                  fitSky(feature.properties.id);
                }}
              >
                <span className="map-sky__dot" data-kind={feature.properties.kind} />
                <span>{feature.properties.name}</span>
                <span className="map-sky__kind">{feature.properties.kind_zh}</span>
              </button>
            ))}
          </div>
          {skyList ? (
            <div className="map-sky__list">
              <p className="map-sky__note">
                {party === 2
                  ? '这一版的夜空只标吉布斯顿。3 月 1 日晚上开车到这里看南天亮带。'
                  : '上面两圈是离皇后镇最近的大概位置。下面是整份认证区，不拿来当这次的观测点。'}
              </p>
              {parks.features.map((feature) => (
                <button
                  key={feature.properties.id}
                  type="button"
                  className="map-sky__item"
                  onClick={() => {
                    setSky(skyFromProps(feature.properties));
                    setLeg(null);
                    fitSky(feature.properties.id);
                  }}
                >
                  <span className="map-sky__dot" data-kind={feature.properties.kind} />
                  <span>{feature.properties.name}</span>
                  <span className="map-sky__kind">{feature.properties.kind_zh}</span>
                </button>
              ))}
              {darkSky.omitted ? <p className="map-sky__note">{darkSky.omitted}</p> : null}
            </div>
          ) : null}
        </section>
      ) : null}
      {sky ? (
        <article className="map-leg" style={{ '--leg-ink': SKY_INK[sky.kind] ?? '#c4b5fd' } as CSSProperties} aria-live="polite">
          <div className="map-leg__top">
            <p className="map-leg__kicker">
              {sky.local ? `附近 · ${sky.kindZh}` : `${sky.kindZh} · ${sky.year}`}
            </p>
            <button type="button" className="map-leg__close" onClick={() => setSky(null)}>
              关闭
            </button>
          </div>
          <p className="map-leg__route">{sky.name}</p>
          <p className="map-leg__meta">
            {sky.local ? '大概一圈，不是边界' : `认证面积 ${sky.km2} km²${sky.approx ? ' · 这圈是近似' : ''}`}
          </p>
          <p className="map-leg__note map-leg__note--long">{sky.note}</p>
          <p className="map-leg__note map-leg__note--long">{sky.source}</p>
        </article>
      ) : null}
      {!sky && leg ? (
        <article className="map-leg" style={{ '--leg-ink': leg.ink } as CSSProperties} aria-live="polite">
          <div className="map-leg__top">
            <p className="map-leg__kicker">这一段</p>
            <button type="button" className="map-leg__close" onClick={() => setLeg(null)}>
              关闭
            </button>
          </div>
          <p className="map-leg__route">
            <span>{leg.fromName}</span>
            <span className="map-leg__arrow" aria-hidden>
              →
            </span>
            <span>{leg.toName}</span>
          </p>
          <p className="map-leg__meta">{leg.caption}</p>
          {leg.detail && leg.detail !== leg.caption ? <p className="map-leg__note">{leg.detail}</p> : null}
        </article>
      ) : null}
      <div className={`map-tools${toolsOpen ? '' : ' is-shut'}`}>
        <button
          type="button"
          aria-expanded={toolsOpen}
          aria-label={toolsOpen ? '收起地图工具' : '展开地图工具'}
          title={toolsOpen ? '收起' : '展开'}
          onClick={() => setToolsOpen((open) => !open)}
        >
          <ToolIcon name={toolsOpen ? 'fold' : 'unfold'} />
        </button>
        {toolsOpen ? (
          <>
            <button
              type="button"
              className={locState === 'on' || locState === 'wait' ? 'is-on' : ''}
              data-testid="locate"
              aria-label={locState === 'on' || locState === 'wait' ? '停止定位' : '我的位置'}
              title={locState === 'on' || locState === 'wait' ? '停止定位' : '我的位置'}
              onClick={() => (locState === 'on' || locState === 'wait' ? stopLocate() : startLocate())}
            >
              <ToolIcon name="locate" />
            </button>
            <button type="button" aria-label="放大" title="放大" onClick={() => mapRef.current?.zoomIn()}>
              <ToolIcon name="in" />
            </button>
            <button type="button" aria-label="缩小" title="缩小" onClick={() => mapRef.current?.zoomOut()}>
              <ToolIcon name="out" />
            </button>
            <button type="button" aria-label="看行程" title="看行程" onClick={fitTrip}>
              <ToolIcon name="fit" />
            </button>
            <button
              type="button"
              className={skyOn ? 'is-on' : ''}
              aria-pressed={skyOn}
              aria-label={skyOn ? '隐藏夜空标记' : '显示夜空标记'}
              title={skyOn ? '隐藏夜空标记' : '显示夜空标记'}
              onClick={() => {
                setSkyOn((on) => !on);
                if (skyOn) setSky(null);
              }}
            >
              <ToolIcon name="sky" />
            </button>
          </>
        ) : null}
      </div>
      {locNote ? <p className="map-pill">{locNote}</p> : null}
      {styleError ? (
        <p className="map-pill map-pill--warn">底图暂时没载入。行程点仍会标在图上，检查网络后再打开这一页。</p>
      ) : null}
      {model.located.length === 0 ? <p className="map-pill">这一范围里没有带坐标的站点。</p> : null}
    </div>
  );
}
