import * as d3 from 'd3'
import { useEffect, useRef, useState } from 'react'

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(640)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const ro = new ResizeObserver(e => setW(Math.max(260, e[0].contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

export type Series = { key: string; label: string; color: string; dash?: boolean; values: (number | null)[] }

/**
 * Line chart over categorical x (equally spaced), labelled at line ends, with a
 * crosshair tooltip that lists every series at the nearest x.
 */
export function LineChart({ xs, series, yFmt, xFmt = String, height = 260, yLabel, xLabel, logX = false, zero = true }: {
  xs: (string | number)[]; series: Series[]; yFmt: (v: number) => string; xFmt?: (v: any) => string
  height?: number; yLabel?: string; xLabel?: string; logX?: boolean; zero?: boolean
}) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hi, setHi] = useState<number | null>(null)
  const m = { t: 22, r: w < 480 ? 104 : 128, b: xLabel ? 50 : 30, l: 56 }
  const all = series.flatMap(s => s.values.filter((v): v is number => v != null))
  const y = d3.scaleLinear().domain([zero ? 0 : (d3.min(all) ?? 0) * 0.92, (d3.max(all) ?? 1) * 1.06]).nice().range([height - m.b, m.t])
  const xv = xs.map(Number)
  const x = logX
    ? d3.scaleLog().domain(d3.extent(xv) as [number, number]).range([m.l, w - m.r])
    : d3.scalePoint<number>().domain(xs.map((_, i) => i)).range([m.l, w - m.r])
  const px = (i: number) => (logX ? (x as d3.ScaleLogarithmic<number, number>)(xv[i]) : (x as d3.ScalePoint<number>)(i)!)
  const line = (vals: (number | null)[]) =>
    d3.line<number | null>().defined(v => v != null).x((_, i) => px(i)).y(v => y(v!)).curve(d3.curveMonotoneX)(vals) ?? ''

  // End labels, nudged apart so none overlap.
  const ends = series.map(s => {
    let i = s.values.length - 1; while (i > 0 && s.values[i] == null) i--
    return { s, y: y(s.values[i] ?? 0) }
  }).sort((a, b) => a.y - b.y)
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15
  // Keep the labels inside the plot: if the lowest one ran past the x axis, push the stack back up.
  const floor = height - m.b - 4
  if (ends.length && ends[ends.length - 1].y > floor) {
    ends[ends.length - 1].y = floor
    for (let i = ends.length - 2; i >= 0; i--) if (ends[i + 1].y - ends[i].y < 15) ends[i].y = ends[i + 1].y - 15
  }
  const every = Math.ceil(xs.length / Math.max(2, Math.floor((w - m.l - m.r) / 64)))

  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), mx = e.clientX - r.left
    let best = 0, d = Infinity
    xs.forEach((_, i) => { const dd = Math.abs(px(i) - mx); if (dd < d) { d = dd; best = i } })
    setHi(best)
  }
  return (
    <div ref={ref} className="chart">
      <svg width={w} height={height} onPointerMove={move} onPointerLeave={() => setHi(null)} role="img">
        {y.ticks(4).map(t => (
          <g key={t}>
            <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="tick">{yFmt(t)}</text>
          </g>
        ))}
        {xs.map((v, i) => (i % every === 0 || (i === xs.length - 1 && i % every >= every / 2)) && (
          <text key={i} x={px(i)} y={height - m.b + 18} textAnchor="middle" className="tick">{xFmt(v)}</text>
        ))}
        {yLabel && <text x={m.l - 8} y={6} className="tick axis">{yLabel}</text>}
        {xLabel && <text x={(m.l + w - m.r) / 2} y={height - 6} textAnchor="middle" className="tick axis">{xLabel}</text>}
        {hi != null && <line x1={px(hi)} x2={px(hi)} y1={m.t} y2={height - m.b} className="cross" />}
        {series.map(s => (
          <path key={s.key} d={line(s.values)} fill="none" stroke={s.color} strokeWidth={2.4}
            strokeDasharray={s.dash ? '5 5' : undefined} strokeLinejoin="round" />
        ))}
        {series.map(s => s.values.map((v, i) => v != null && (xs.length < 12 || i === hi) && (
          <circle key={s.key + i} cx={px(i)} cy={y(v)} r={i === hi ? 4.5 : 3} fill={s.color} />
        )))}
        {ends.map(({ s, y: yy }) => (
          <text key={s.key} x={w - m.r + 10} y={yy} dy="0.32em" fill={s.color} className="end">{s.label}</text>
        ))}
      </svg>
      {hi != null && (
        <div className="ctip glass" style={{ left: Math.min(Math.max(px(hi) - 90, 0), w - 190) }}>
          <b>{xFmt(xs[hi])}</b>
          {series.filter(s => s.values[hi] != null).sort((a, b) => b.values[hi]! - a.values[hi]!).map(s => (
            <span key={s.key}><i style={{ background: s.color }} />{s.label}<em>{yFmt(s.values[hi]!)}</em></span>
          ))}
        </div>
      )}
    </div>
  )
}
