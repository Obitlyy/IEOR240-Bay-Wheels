/** Shapes of data.json, the plan definitions, and the loader. */

export type Policy = 'none' | 'ev' | 'saa' | 'oracle'
/** The three plans that actually move bikes, and so can be shown on the map. */
export type Plan = Exclude<Policy, 'none'>

export type Station = { id: string; name: string; lat: number; lon: number; cap: number; region: string; meanL: number; sdL: number }
export type Move = { f: string; t: string; n: number }
export type Row = Record<string, number | string | null>
export type Data = {
  meta: { test_start: string; test_end: string; sample_day: string; n_days: number; params: Record<string, number> }
  stations: Station[]
  moves: Record<Plan, Move[]>
  summary: Row[]; daily: Row[]; K: Row[]; B: Row[]; pen: Row[]; bench: Row[]
}

export const POLICY: Record<Policy, { label: string; long: string; color: string }> = {
  none: { label: 'No rebalancing', long: 'Leaves the bikes wherever riders dropped them', color: '#8b95a1' },
  ev: { label: 'Average-day plan', long: 'Plans around one typical day, based on the average of the last 20 similar days', color: '#b5532e' },
  saa: { label: 'Many-days plan', long: "Plans around all of the last 20 similar days, so it's ready for both busy and quiet days", color: '#0e7c6b' },
  oracle: { label: 'Perfect hindsight', long: "Knows exactly what tomorrow will bring. That's impossible in real life, so it serves as the best-case benchmark", color: '#4f5bb3' },
}
export const POLICIES: Policy[] = ['none', 'ev', 'saa', 'oracle']
export const PLANS: Plan[] = ['ev', 'saa', 'oracle']

/** Map roles: stations giving bikes away, and stations left alone. */
export const SEND = '#c48a17', IDLE = '#b4bcc6'

/** Load data.json and report bytes received while it arrives. */
export async function loadData(onBytes: (n: number) => void): Promise<Data> {
  const res = await fetch('./data.json')
  if (!res.ok || !res.body) throw new Error('data.json ' + res.status)
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
    n += value.length
    onBytes(n)
  }
  const buf = new Uint8Array(n)
  let offset = 0
  for (const p of parts) { buf.set(p, offset); offset += p.length }
  return JSON.parse(new TextDecoder().decode(buf))
}
