import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { LineChart, type Series } from './charts'
import { IDLE, loadData, num, POLICIES, POLICY, SEND, usd, type Data, type Policy } from './data'
import type { Metric } from './MapView'

const MapView = lazy(() => import('./MapView'))
type Plan = 'ev' | 'saa' | 'oracle'

const f = (r: Record<string, any>, k: string) => Number(r[k])
const Bike = ({ color, small }: { color: string; small?: boolean }) => (
  <svg className={small ? 'bike sm' : 'bike'} viewBox="0 0 24 24" aria-hidden="true" style={{ background: color }}>
    <g fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" transform="translate(3.6 3.6) scale(.7)">
      <circle cx="5.5" cy="16" r="3.6" /><circle cx="18.5" cy="16" r="3.6" />
      <path d="M5.5 16 9.6 8.4h6.2L18.5 16M9.6 8.4 12.6 16h-7.1M15.8 8.4l-1-2.4h2.6M8.3 6h3" />
    </g>
  </svg>
)
const md = (s: string) => new Date(s + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

export default function App() {
  const [data, setData] = useState<Data | null>(null)
  const [bytes, setBytes] = useState(0)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { loadData(setBytes).then(setData).catch(e => setErr(String(e))) }, [])
  if (err) return <p className="boot">Could not load the results file ({err}).</p>
  if (!data) return <p className="boot">Loading results… {(bytes / 1024).toFixed(0)} KB received</p>
  return <Dashboard d={data} />
}

function Dashboard({ d }: { d: Data }) {
  const [plan, setPlan] = useState<Plan>('saa')
  const [metric, setMetric] = useState<Metric>('cap')
  const [sel, setSel] = useState<string | null>(null)
  const hero = useRef<HTMLElement>(null)

  const { p_e, p_f } = d.meta.params
  const sum = useMemo(() => Object.fromEntries(d.summary.map(r => [r.policy as Policy, r])), [d])
  const cost = (p: Policy) => f(sum[p], 'total_cost')
  const vss = cost('ev') - cost('saa'), evpi = cost('saa') - cost('oracle')
  const days = useMemo(() => [...new Set(d.daily.map(r => r.day as string))].sort(), [d])
  const daily = (p: Policy, k: string) => days.map(day => f(d.daily.find(r => r.day === day && r.policy === p)!, k))
  const saaWins = days.filter((_, i) => daily('saa', 'total_cost')[i] < daily('ev', 'total_cost')[i]).length
  const moves = d.moves[plan]
  const moved = moves.reduce((a, m) => a + m.n, 0)
  const byId = useMemo(() => new Map(d.stations.map(s => [s.id, s])), [d])
  const pick = (id: string) => { setSel(id); hero.current?.scrollIntoView({ behavior: 'smooth' }) }

  const sweep = (rows: typeof d.K, xk: string, yk: string, ps: Policy[]) => {
    const xs = [...new Set(rows.map(r => f(r, xk)))].sort((a, b) => a - b)
    const series: Series[] = ps.map(p => ({
      key: p, label: POLICY[p].label.replace(' (SAA)', ''), color: POLICY[p].color, dash: p === 'oracle' || p === 'none',
      values: xs.map(x => { const r = rows.find(r => f(r, xk) === x && r.policy === p); return r ? f(r, yk) : null }),
    }))
    return { xs, series }
  }
  const K = sweep(d.K, 'K', 'total_cost', ['ev', 'saa', 'oracle'])
  const pen = sweep(d.pen, 'p_e', 'bikes_moved', ['ev', 'saa'])
  const penCost = sweep(d.pen, 'p_e', 'total_cost', ['ev', 'saa'])
  const B = sweep(d.B, 'B', 'total_cost', ['ev', 'saa', 'oracle'])
  const shadow = sweep(d.B, 'B', 'crew_shadow_price_binding', ['ev', 'saa'])

  const parts = POLICIES.map(p => ({
    p, move: f(sum[p], 'move_cost'), pick: p_e * f(sum[p], 'lost_pickups'), ret: p_f * f(sum[p], 'lost_returns'),
  }))
  const maxCost = Math.max(...parts.map(x => x.move + x.pick + x.ret))

  const bench = useMemo(() => {
    const keys = [...new Set(d.bench.map(r => `${r.region}|${r.K}`))]
    return keys.map(k => {
      const [region, Kv] = k.split('|')
      const g = (m: string) => d.bench.find(r => r.region === region && String(r.K) === Kv && r.method === m)!
      return { region: region === 'sf' ? 'San Francisco' : 'East Bay', K: Kv, n: f(g('highs-ds'), 'n_vars'), ds: f(g('highs-ds'), 'solve_time_median'), ipm: f(g('highs-ipm'), 'solve_time_median') }
    })
  }, [d])
  const lmin = Math.log10(0.01), lmax = Math.log10(3)
  const lw = (t: number) => ((Math.log10(t) - lmin) / (lmax - lmin)) * 100

  const topped = useMemo(() => {
    const m = new Map<string, number>()
    for (const v of d.moves.saa) m.set(v.t, (m.get(v.t) ?? 0) + v.n)
    return [...m].map(([id, n]) => ({ s: byId.get(id)!, n })).sort((a, b) => b.n - a.n || b.s.sdL - a.s.sdL)
  }, [d, byId])
  const sdMax = Math.max(...topped.map(t => t.s.sdL))

  return (
    <>
      <div className="topbar">
        <span className="brand">Bay Wheels</span>
        <span className="meta">IEOR 240 course project · East Bay · {md(d.meta.test_start)} to {md(d.meta.test_end)}, 2026</span>
      </div>
      <section className="intro">
        <h1>Which bikes should a bike‑share company move overnight?</h1>
        <div className="intro-text">
          <p className="answer">If the company plans for a range of possible tomorrows instead of one average day, it saves <em>{usd(vss)}</em> a day ({Math.round(vss / cost('ev') * 100)}%).</p>
          <p className="answer2">That adds up to roughly ${Math.round(vss * 365 / 1000)},000 a year across these {d.stations.length} stations, and it gets there while moving fewer bikes.</p>
          <p className="caveat">Dollar figures use the cost estimates we assumed for the study, not Bay Wheels' own numbers.</p>
        </div>
        <figure className="intro-chart" aria-labelledby="cost-h">
          <figcaption>
            <h2 id="cost-h">Average cost per day, {md(d.meta.test_start)} to {md(d.meta.test_end)}</h2>
            <p>This counts the truck moves plus every rider who couldn't get or return a bike. Lower is better.</p>
          </figcaption>
          <ul className="cost">
            {POLICIES.map(p => (
              <li key={p} className={'p-' + p}>
                <span className="cl">{POLICY[p].label}</span>
                <span className="cb"><i style={{ width: (cost(p) / cost('none')) * 100 + '%' }} /></span>
                <b>{usd(cost(p), 0)}</b>
              </li>
            ))}
          </ul>
          <p className="note">Perfect hindsight isn't a real option, since nobody knows tomorrow in advance. We include it to show how much better forecasting could still save, about {usd(evpi, 0)} a day.</p>
        </figure>
      </section>

      <section className="context" aria-label="Background">
        <ol className="story">
          <li><b>The problem</b><span>Bay Wheels rents bikes from stations across the Bay Area. Riders pick up a bike at one station and drop it off at another, so by evening some stations have run dry while others are packed. Anyone who can't find a bike, or can't find an open spot to return one, is a lost customer.</span></li>
          <li><b>The fix</b><span>Every night, crews load bikes onto trucks and move them from crowded stations to ones that are likely to run out. Trucks and crews aren't free, so the company has to decide which moves are worth making.</span></li>
          <li><b>What we tested</b><span>We took {d.meta.n_days} days of real rides at {d.stations.length} stations in Berkeley, Emeryville and Oakland and compared different ways of making that decision. The map below shows the moves for one night.</span></li>
        </ol>
      </section>

      <header ref={hero} className="hero">
        <aside className="side">
          <section className="block" aria-labelledby="map-h">
            <h2 id="map-h">The map: overnight moves, Nov 16 to 17</h2>
            <div className="seg" role="radiogroup" aria-label="Which plan the map shows">
              {(['ev', 'saa', 'oracle'] as Plan[]).map(p => (
                <button key={p} id={'plan-' + p} role="radio" aria-checked={plan === p} className={plan === p ? 'on' : ''}
                  style={{ '--c': POLICY[p].color } as React.CSSProperties} onClick={() => setPlan(p)}>
                  {POLICY[p].label}
                </button>
              ))}
            </div>
            <p className="sub">{POLICY[plan].long}. That night it moves <b style={{ color: POLICY[plan].color }}>{moved} bikes</b> in {moves.length} truck trips.</p>
            <ul className="legend">
              <li><Bike color={POLICY[plan].color} /><span><b>Gets bikes:</b> the crew drops bikes off here, because riders would otherwise empty it by morning.</span></li>
              <li><Bike color={SEND} /><span><b>Gives bikes:</b> the crew takes extra bikes away, so the station doesn't fill up and leave riders nowhere to park.</span></li>
              <li><Bike color={IDLE} small /><span><b>Left alone:</b> nothing needs to change here tonight.</span></li>
              <li><span className="arcsw" aria-hidden="true" /><span><b>Arc:</b> one truck trip, from the station giving bikes to the one getting them. Thicker arcs mean more bikes.</span></li>
            </ul>
            <div className="row">
              <span className="sub" id="size-label">Circle size</span>
              <div className="seg small" role="radiogroup" aria-labelledby="size-label">
                <button id="m-cap" role="radio" aria-checked={metric === 'cap'} className={metric === 'cap' ? 'on' : ''} onClick={() => setMetric('cap')}>Docks</button>
                <button id="m-vol" role="radio" aria-checked={metric === 'vol'} className={metric === 'vol' ? 'on' : ''} onClick={() => setMetric('vol')}>Unpredictability</button>
              </div>
            </div>
            <p className="hint">{metric === 'cap' ? 'Bigger circles mean more docks (spots to park a bike).' : 'Bigger circles mean demand at that station swings a lot from day to day.'} Tap a station to see its details.</p>
          </section>
        </aside>
        <div className="stage">
          <p className="mapcap glass">Each circle is a bike-share station. Each arc shows bikes moved by truck on the night of Nov 16 to 17.</p>
          <Suspense fallback={<p className="boot">Loading the map of the East Bay…</p>}>
            <MapView stations={d.stations} moves={moves} policy={plan} metric={metric} selected={sel} onSelect={setSel} />
          </Suspense>
        </div>
      </header>

      <main>
        <section className="band" id="explain">
          <div className="head">
            <h2>How to read this page</h2>
            <p>Bay Wheels is the Bay Area's bike-share system. Riders take a bike from one station and leave it at another, so over the course of a day some stations empty out and others fill up. Moving bikes overnight fixes that, but trucks and crews cost money, so the real question is which bikes are worth moving.</p>
          </div>
          <div className="gloss">
            <article className="card">
              <h3>The four ways of planning</h3>
              <dl className="terms">
                {POLICIES.map(p => (
                  <div key={p}><dt><i style={{ background: POLICY[p].color }} />{POLICY[p].label}</dt><dd>{POLICY[p].long}.</dd></div>
                ))}
              </dl>
              <p className="aside">In the course report, these are called no rebalancing, the deterministic (expected-value) model, the stochastic model solved with sample average approximation (SAA), and the oracle.</p>
            </article>
            <article className="card">
              <h3>What counts as a cost</h3>
              <dl className="terms">
                <div><dt><i className="seg-move" />Moving bikes</dt><dd>${d.meta.params.h} to handle each bike, plus {usd(d.meta.params.kappa)} per bike for every kilometre driven.</dd></div>
                <div><dt><i className="seg-pick" />Failed pickup</dt><dd>A rider shows up and there are no bikes. We count each one as a ${p_e} loss.</dd></div>
                <div><dt><i className="seg-ret" />Failed return</dt><dd>A rider shows up to return a bike and every dock is full. We count each one as a ${p_f} loss.</dd></div>
              </dl>
              <p className="aside">These dollar amounts are our own estimates for the study, not Bay Wheels' actual figures.</p>
            </article>

          </div>
          <ol className="steps" aria-label="How each plan was tested">
            <li><b>Plan the night</b><span>Each evening from {md(d.meta.test_start)} to {md(d.meta.test_end)}, each approach picks its moves using only what happened on earlier days. Weekdays are compared with weekdays and weekends with weekends.</span></li>
            <li><b>Replay the next day</b><span>We replay the next day's real rides in order, starting from wherever each plan left the bikes.</span></li>
            <li><b>Add up the cost</b><span>We count every failed pickup and return, plus the cost of the moves. The next night starts from wherever the bikes ended up.</span></li>
          </ol>
        </section>

        <section className="band" id="daily">
          <div className="head">
            <h2>Planning for many days was cheaper on {saaWins} of {d.meta.n_days} days</h2>
            <p>Each line shows one approach's total cost for that day, including truck moves and failed pickups and returns. Lower is better. Hover over a day to compare.</p>
          </div>
          <div className="card wide">
            <LineChart xs={days} xFmt={md} yFmt={v => usd(v, 0)} height={320} yLabel="Cost per day"
              series={POLICIES.map(p => ({ key: p, label: POLICY[p].label, color: POLICY[p].color, dash: p === 'oracle' || p === 'none', values: daily(p, 'total_cost') }))} />
          </div>
        </section>

        <section className="band grid">
          <article className="card" id="breakdown">
            <h3>Most of the saving comes from fewer riders finding a station empty</h3>
            <p>Average cost per day, broken down by where the money goes. Doing nothing is by far the most expensive, because so many riders can't get or return a bike.</p>
            <div className="bars">
              {parts.map(({ p, move, pick, ret }) => (
                <div key={p} className="brow">
                  <span className="bl">{POLICY[p].label}</span>
                  <div className="track">
                    <i className="seg-move" style={{ width: (move / maxCost) * 100 + '%' }} title={'Moving bikes ' + usd(move)} />
                    <i className="seg-pick" style={{ width: (pick / maxCost) * 100 + '%' }} title={'Failed pickups ' + usd(pick)} />
                    <i className="seg-ret" style={{ width: (ret / maxCost) * 100 + '%' }} title={'Failed returns ' + usd(ret)} />
                  </div>
                  <b>{usd(move + pick + ret)}</b>
                </div>
              ))}
            </div>
            <p className="key"><span><i className="seg-move" />moving bikes</span><span><i className="seg-pick" />failed pickups (no bike)</span><span><i className="seg-ret" />failed returns (no free dock)</span></p>
          </article>

          <article className="card" id="scenarios">
            <h3>Looking back five days already gets most of the benefit</h3>
            <p>How the average cost changes depending on how many past days each plan looks at. With just one day, both plans see the same thing and tie. The many-days plan gets noticeably better as it has more days to learn from.</p>
            <LineChart xs={K.xs} series={K.series} yFmt={v => usd(v, 0)} xFmt={String} xLabel="Number of past similar days each plan looks at" height={270} zero={false} yLabel="Cost per day" />
          </article>

          <article className="card" id="penalty">
            <h3>When failed rides cost more, only the many-days plan moves more bikes</h3>
            <p>How many bikes each plan moves per night as we raise the assumed cost of a failed pickup (a failed return counts as half that). The average-day plan stops once it has covered a typical day. The many-days plan keeps adding a safety cushion.</p>
            <LineChart xs={pen.xs} series={pen.series} yFmt={v => num(v, 0)} xFmt={v => '$' + v} xLabel="Loss counted for each failed pickup" height={270} yLabel="Bikes moved per night" />
            <div className="figs">
              {penCost.xs.map((x, i) => (
                <div key={x}><span>At ${x}</span><b>{usd(penCost.series[0].values[i]! - penCost.series[1].values[i]!)}</b><small>saved per day with the many-days plan</small></div>
              ))}
            </div>
          </article>

          <article className="card" id="crew">
            <h3>One more bike of crew capacity is worth most when crews are small</h3>
            <p>The top chart shows the average daily cost as the crew is allowed to move more bikes each night. The bottom chart shows how much the plan expects to save by moving one extra bike, on nights when the crew is already at its limit.</p>
            <LineChart xs={B.xs} series={B.series} yFmt={v => usd(v, 0)} xFmt={String} xLabel="Bikes the crew can move per night" height={270} yLabel="Cost per day" />
            <LineChart xs={shadow.xs} series={shadow.series} yFmt={v => usd(v)} xFmt={String} xLabel="Bikes the crew can move per night" height={190} yLabel="Saving from one more bike" />
          </article>

          <article className="card" id="solvers">
            <h3>The computer finds each night's plan in under a third of a second</h3>
            <p>How long the computer takes to work out one night's plan, using two standard methods for this kind of problem (a linear program). Dual simplex is faster every time. Each row is a different problem size, either the East Bay or a larger San Francisco test, looking back between 1 and 40 days.</p>
            <div className="bars">
              {bench.map(b => (
                <div key={b.region + b.K} className="brow two">
                  <span className="bl">{b.region}, {b.K} {b.K === '1' ? 'day' : 'days'}<small>{(b.n / 1000).toFixed(1)}k unknowns</small></span>
                  <div>
                    <div className="track thin"><i style={{ width: lw(b.ds) + '%', background: 'var(--saa)' }} /></div>
                    <div className="track thin"><i style={{ width: lw(b.ipm) + '%', background: 'var(--oracle)' }} /></div>
                  </div>
                  <b>{(b.ds * 1000).toFixed(0)}<small> / {(b.ipm * 1000).toFixed(0)} ms</small></b>
                </div>
              ))}
            </div>
            <p className="key"><span><i style={{ background: 'var(--saa)' }} />dual simplex</span><span><i style={{ background: 'var(--oracle)' }} />interior point</span><span>bars use a log scale (ms = milliseconds)</span></p>
          </article>

          <article className="card" id="stations">
            <h3>Where the many-days plan drops bikes on the night shown</h3>
            <p>These are the stations getting bikes on the night of Nov 16 to 17, and how many each one gets. The bar shows how much demand at each station swings from day to day, which is why it gets extra bikes. Click a station to find it on the map.</p>
            <ul className="rank">
              {topped.map(({ s, n }) => (
                <li key={s.id}>
                  <button id={'st-' + s.id} onClick={() => pick(s.id)} className={sel === s.id ? 'on' : ''}>
                    <span className="nm">{s.name}<small>{s.region} · {s.cap} docks</small></span>
                    <span className="sd" title={'Swings by about ' + s.sdL.toFixed(1) + ' bikes a day'}><i style={{ width: (s.sdL / sdMax) * 100 + '%' }} /></span>
                    <b>+{n} bikes</b>
                  </button>
                </li>
              ))}
            </ul>
          </article>
        </section>

        <footer className="band foot">
          <h3>About this study</h3>
          <div className="foot-body">
            <p>This is a course project for IEOR 240. Technically, the average-day plan is a minimum-cost network flow model, and the many-days plan is a two-stage stochastic program that treats each of the last {d.meta.params.K} similar days as one possible tomorrow. Perfect hindsight uses the same model with the real next day and is only a benchmark.</p>
            <div className="limits">
              <p className="limits-h">Every plan works within the same limits</p>
              <dl className="params">
                <div><dt>Handling a bike</dt><dd>${d.meta.params.h} each</dd></div>
                <div><dt>Driving</dt><dd>{usd(d.meta.params.kappa)} per bike per km</dd></div>
                <div><dt>Crew capacity</dt><dd>{d.meta.params.B} bikes a night</dd></div>
                <div><dt>Failed pickup</dt><dd>${p_e} each</dd></div>
                <div><dt>Failed return</dt><dd>${p_f} each</dd></div>
                <div><dt>Longest move</dt><dd>{d.meta.params.R_km} km</dd></div>
              </dl>
            </div>
          </div>
          <p className="src">Data: Bay Wheels trip records, September to November 2026, with station dock counts from the Bay Wheels public feed. Map © OpenStreetMap contributors, served by OpenFreeMap.</p>
        </footer>
      </main>
    </>
  )
}
