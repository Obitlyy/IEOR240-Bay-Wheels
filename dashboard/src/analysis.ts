/**
 * Everything the page shows that is worked out from data.json, as plain
 * functions with no React, so the numbers can be read and checked in one place.
 */
import type { Series } from './charts'
import { POLICIES, POLICY, type Data, type Policy, type Row, type Station } from './data'

const field = (row: Row, key: string) => Number(row[key])

export type Sweep = { xs: number[]; series: Series[] }

/** One line per policy across the values of a swept parameter (K, B or p_e). */
function sweep(rows: Row[], xKey: string, yKey: string, policies: Policy[]): Sweep {
  const xs = [...new Set(rows.map(r => field(r, xKey)))].sort((a, b) => a - b)
  const series = policies.map(p => ({
    key: p, label: POLICY[p].label, color: POLICY[p].color, dash: p === 'oracle' || p === 'none',
    values: xs.map(x => {
      const row = rows.find(r => field(r, xKey) === x && r.policy === p)
      return row ? field(row, yKey) : null
    }),
  }))
  return { xs, series }
}

export type Stats = ReturnType<typeof analyse>

export function analyse(d: Data) {
  const { p_e, p_f } = d.meta.params
  const summary = Object.fromEntries(d.summary.map(r => [r.policy as Policy, r])) as Record<Policy, Row>
  const cost = (p: Policy) => field(summary[p], 'total_cost')

  const days = [...new Set(d.daily.map(r => r.day as string))].sort()
  const dailyCost = (p: Policy) =>
    days.map(day => field(d.daily.find(r => r.day === day && r.policy === p)!, 'total_cost'))
  const saaDaily = dailyCost('saa'), evDaily = dailyCost('ev')

  const costParts = POLICIES.map(p => ({
    p,
    move: field(summary[p], 'move_cost'),
    pick: p_e * field(summary[p], 'lost_pickups'),
    ret: p_f * field(summary[p], 'lost_returns'),
  }))

  return {
    cost,
    vss: cost('ev') - cost('saa'),
    evpi: cost('saa') - cost('oracle'),
    days,
    dailyCost,
    saaWins: days.filter((_, i) => saaDaily[i] < evDaily[i]).length,
    costParts,
    maxCost: Math.max(...costParts.map(x => x.move + x.pick + x.ret)),
    lookback: sweep(d.K, 'K', 'total_cost', ['ev', 'saa', 'oracle']),
    penaltyMoves: sweep(d.pen, 'p_e', 'bikes_moved', ['ev', 'saa']),
    penaltyCost: sweep(d.pen, 'p_e', 'total_cost', ['ev', 'saa']),
    crewCost: sweep(d.B, 'B', 'total_cost', ['ev', 'saa', 'oracle']),
    crewShadow: sweep(d.B, 'B', 'crew_shadow_price_binding', ['ev', 'saa']),
    solverRuns: solverRuns(d.bench),
    receiving: receivingStations(d),
  }
}

/** Dual simplex and interior point times side by side, one row per problem size. */
function solverRuns(bench: Row[]) {
  const sizes = [...new Set(bench.map(r => `${r.region}|${r.K}`))]
  return sizes.map(size => {
    const [region, K] = size.split('|')
    const run = (method: string) => bench.find(r => r.region === region && String(r.K) === K && r.method === method)!
    return {
      region: region === 'sf' ? 'San Francisco' : 'East Bay',
      K,
      vars: field(run('highs-ds'), 'n_vars'),
      simplex: field(run('highs-ds'), 'solve_time_median'),
      interior: field(run('highs-ipm'), 'solve_time_median'),
    }
  })
}

/** Stations the many-days plan sends bikes to on the sample night, most bikes first. */
function receivingStations(d: Data): { s: Station; n: number }[] {
  const byId = new Map(d.stations.map(s => [s.id, s]))
  const bikes = new Map<string, number>()
  for (const m of d.moves.saa) bikes.set(m.t, (bikes.get(m.t) ?? 0) + m.n)
  return [...bikes].map(([id, n]) => ({ s: byId.get(id)!, n })).sort((a, b) => b.n - a.n || b.s.sdL - a.s.sdL)
}

/** Solve times on a log scale from 10 ms to 3 s, as a bar width in percent. */
export function logWidth(seconds: number) {
  const lo = Math.log10(0.01), hi = Math.log10(3)
  return ((Math.log10(seconds) - lo) / (hi - lo)) * 100
}
