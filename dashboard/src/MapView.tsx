import { MapboxOverlay } from '@deck.gl/mapbox'
import { ArcLayer, IconLayer, ScatterplotLayer } from '@deck.gl/layers'
import maplibregl, { type Map as MLMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { IDLE, POLICY, SEND, type Move, type Station } from './data'

export type Metric = 'cap' | 'vol'
type Plan = 'ev' | 'saa' | 'oracle'
type Props = {
  stations: Station[]; moves: Move[]; policy: Plan; metric: Metric
  selected: string | null; onSelect: (id: string | null) => void
}

// Free OpenStreetMap vector tiles from OpenFreeMap: no API key, no usage limits.
const STYLE = 'https://tiles.openfreemap.org/styles/positron'
const HOME = { center: [-122.268, 37.836] as [number, number], zoom: 11.9, pitch: 52, bearing: -18 }

// A bicycle glyph drawn as white strokes; deck.gl uses it as a mask and recolours it per station.
const BIKE = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="5.5" cy="16" r="3.6"/><circle cx="18.5" cy="16" r="3.6"/>
  <path d="M5.5 16 9.6 8.4h6.2L18.5 16M9.6 8.4 12.6 16h-7.1M15.8 8.4l-1-2.4h2.6M8.3 6h3"/></svg>`)
const ICON = { url: BIKE, width: 96, height: 96, mask: true }

const rgb = (hex: string, a = 255): [number, number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a]
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
// Nothing covers the map any more, so it only needs a small margin. Zoom follows the map's own width.
const pad = () => ({ top: 60, bottom: 40, left: 40, right: 70 })
const homeZoom = (w: number) => Math.max(10.9, Math.min(12.9, 12.35 + Math.log2(w / 1000) * 0.7))
// Light basemap with the water tinted so the shoreline reads clearly.
const TINT: [string, string, unknown][] = [
  ['water', 'fill-color', '#cbd8e3'],
  ['waterway', 'line-color', '#cbd8e3'],
  ['water_name', 'text-color', '#6f8397'],
]

export default function MapView({ stations, moves, policy, metric, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<MLMap | null>(null)
  const overlay = useRef<MapboxOverlay | null>(null)
  const [hover, setHover] = useState<{ s: Station; x: number; y: number } | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'offline'>('loading')

  const byId = useMemo(() => new Map(stations.map(s => [s.id, s])), [stations])
  const bounds = useMemo(() => {
    const lon = stations.map(s => s.lon), lat = stations.map(s => s.lat)
    return [[Math.min(...lon), Math.min(...lat)], [Math.max(...lon), Math.max(...lat)]] as [[number, number], [number, number]]
  }, [stations])
  const home = (m: MLMap, duration = 0) =>
    m.easeTo({ center: [(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2], zoom: homeZoom(m.getContainer().clientWidth), padding: pad(), pitch: HOME.pitch, bearing: HOME.bearing, duration })
  const flow = useMemo(() => {
    const m = new Map<string, number>()
    for (const v of moves) { m.set(v.f, (m.get(v.f) ?? 0) - v.n); m.set(v.t, (m.get(v.t) ?? 0) + v.n) }
    return m
  }, [moves])

  // Map + overlay, created once. The camera only moves when the reader moves it.
  useEffect(() => {
    if (!box.current) return
    const m = new maplibregl.Map({
      container: box.current, style: STYLE, ...HOME, maxPitch: 70, minZoom: 9.5, maxZoom: 17,
      attributionControl: { compact: true }, cooperativeGestures: false,
    })
    m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right')
    m.addControl(new maplibregl.ScaleControl({ unit: 'imperial' }), 'bottom-left')
    const o = new MapboxOverlay({ interleaved: true, layers: [] })
    m.addControl(o)
    m.on('load', () => {
      setState('ready')
      for (const [id, prop, v] of TINT) if (m.getLayer(id)) try { m.setPaintProperty(id, prop as any, v) } catch { /* layer differs */ }
      home(m)
    })
    const t = setTimeout(() => { if (!m.loaded()) setState(s => (s === 'loading' ? 'offline' : s)) }, 12000)
    m.on('styleimagemissing', () => { /* the style names a sprite it does not ship; harmless */ })
    m.on('error', e => { if (!m.isStyleLoaded() && /style|fetch|Failed/i.test(String(e.error?.message))) setState('offline') })
    map.current = m; overlay.current = o
    return () => { clearTimeout(t); m.remove(); map.current = null; overlay.current = null }
  }, [])

  useEffect(() => {
    // Badge radius in pixels: by dock count, or by how much the bikes needed varies day to day.
    const active = (s: Station) => (flow.get(s.id) ?? 0) !== 0 || s.id === selected
    const size = (s: Station) => (metric === 'cap' ? 6 + s.cap * 0.28 : 6 + s.sdL * 2.4) * (active(s) ? 1 : 0.72)
    const role = (s: Station) => { const n = flow.get(s.id) ?? 0; return n > 0 ? POLICY[policy].color : n < 0 ? SEND : IDLE }
    // Stations with moves draw last, so they sit on top of quiet ones.
    const ordered = [...stations].sort((a, b) => Math.abs(flow.get(a.id) ?? 0) - Math.abs(flow.get(b.id) ?? 0) || (a.id === selected ? 1 : 0))
    overlay.current?.setProps({
      layers: [
        new ScatterplotLayer<Station>({
          id: 'station-badges', data: ordered, pickable: true, billboard: true, stroked: true,
          radiusUnits: 'pixels', lineWidthUnits: 'pixels',
          getPosition: s => [s.lon, s.lat], getRadius: s => size(s) * (s.id === selected ? 1.35 : 1),
          getFillColor: s => rgb(role(s), active(s) ? 255 : 210),
          getLineColor: s => (s.id === selected ? [23, 30, 41, 255] : [255, 255, 255, 255]),
          getLineWidth: s => (s.id === selected ? 3 : 1.5),
          updateTriggers: { getFillColor: [policy, selected, flow], getRadius: [metric, selected, flow], getLineColor: selected, getLineWidth: selected },
          transitions: reduced() ? undefined : { getRadius: 300 },
          onHover: i => setHover(i.object ? { s: i.object, x: i.x, y: i.y } : null),
          onClick: i => onSelect(i.object ? i.object.id : null),
        }),
        new IconLayer<Station>({
          id: 'station-bikes', data: ordered, billboard: true, sizeUnits: 'pixels', pickable: false,
          getPosition: s => [s.lon, s.lat], getIcon: () => ICON,
          getSize: s => size(s) * (s.id === selected ? 1.35 : 1) * 1.45,
          getColor: [255, 255, 255, 255],
          updateTriggers: { getSize: [metric, selected, flow] },
        }),
        new ArcLayer<Move>({
          id: 'moves', data: moves, pickable: false, greatCircle: false,
          getSourcePosition: v => { const s = byId.get(v.f)!; return [s.lon, s.lat, 0] },
          getTargetPosition: v => { const s = byId.get(v.t)!; return [s.lon, s.lat, 0] },
          getSourceColor: rgb(SEND), getTargetColor: rgb(POLICY[policy].color),
          getWidth: v => 1.5 + v.n * 1.6, getHeight: 0.45, widthUnits: 'pixels',
          updateTriggers: { getTargetColor: policy },
        }),
      ],
    })
  }, [stations, moves, policy, metric, selected, flow, byId, onSelect, state])

  // Fly to a station picked outside the map (e.g. from the list).
  useEffect(() => {
    const s = selected ? byId.get(selected) : null
    if (s && map.current) map.current.flyTo({ center: [s.lon, s.lat], zoom: 13.6, pitch: 55, duration: reduced() ? 0 : 1400, essential: true })
  }, [selected, byId])

  const reset = () => { onSelect(null); if (map.current) home(map.current, reduced() ? 0 : 1200) }
  const net = hover ? flow.get(hover.s.id) ?? 0 : 0
  return (
    <div className="mapwrap">
      <div ref={box} className="map" aria-label="Map of East Bay bike-share stations" role="region" />
      {hover && (
        <div className="tip glass" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          <b>{hover.s.name}</b>
          <span>{hover.s.region} · {hover.s.cap} docks · demand swings by about {hover.s.sdL.toFixed(1)} bikes a day</span>
          <span>{net > 0 ? `Gets ${net} bike${net > 1 ? 's' : ''} tonight` : net < 0 ? `Gives ${-net} bike${net < -1 ? 's' : ''} to other stations tonight` : 'Left alone tonight'}</span>
        </div>
      )}
      <button id="map-reset" className="reset glass" onClick={reset}>Reset view</button>
      {state !== 'ready' && (
        <p className="mapstate">{state === 'loading' ? 'Loading the map of the East Bay…' : "The map couldn't load because this page can't reach the map server (tiles.openfreemap.org). Everything else on the page still works."}</p>
      )}
    </div>
  )
}
