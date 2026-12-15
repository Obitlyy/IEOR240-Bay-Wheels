/** The daily-cost chart and the grid of analysis cards below it. */
import { logWidth, type Stats } from '../analysis'
import { LineChart } from '../charts'
import { POLICIES, POLICY, type Data } from '../data'
import { num, shortDate, usd } from '../format'

type Props = { d: Data; stats: Stats; selected: string | null; onPick: (stationId: string) => void }

export function Results({ d, stats, selected, onPick }: Props) {
  const { days, dailyCost, saaWins, costParts, maxCost, lookback, penaltyMoves, penaltyCost, crewCost, crewShadow, solverRuns, receiving } = stats
  const maxSwing = Math.max(...receiving.map(r => r.s.sdL))
  const dailySeries = POLICIES.map(p => ({
    key: p, label: POLICY[p].label, color: POLICY[p].color, dash: p === 'oracle' || p === 'none', values: dailyCost(p),
  }))
  return (
    <>
      <section className="band" id="daily">
        <div className="head">
          <h2>Planning for many days was cheaper on {saaWins} of {d.meta.n_days} days</h2>
          <p>Each line shows one approach's total cost for that day, including truck moves and failed pickups and returns. Lower is better. Hover over a day to compare.</p>
        </div>
        <div className="card wide">
          <LineChart xs={days} xFmt={shortDate} yFmt={v => usd(v, 0)} height={320} yLabel="Cost per day" series={dailySeries} />
        </div>
      </section>

      <section className="band grid">
        <article className="card" id="breakdown">
          <h3>Most of the saving comes from fewer riders finding a station empty</h3>
          <p>Average cost per day, broken down by where the money goes. Doing nothing is by far the most expensive, because so many riders can't get or return a bike.</p>
          <div className="bars">
            {costParts.map(({ p, move, pick, ret }) => (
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
          <LineChart xs={lookback.xs} series={lookback.series} yFmt={v => usd(v, 0)} xFmt={String} xLabel="Number of past similar days each plan looks at" height={270} zero={false} yLabel="Cost per day" />
        </article>

        <article className="card" id="penalty">
          <h3>When failed rides cost more, only the many-days plan moves more bikes</h3>
          <p>How many bikes each plan moves per night as we raise the assumed cost of a failed pickup (a failed return counts as half that). The average-day plan stops once it has covered a typical day. The many-days plan keeps adding a safety cushion.</p>
          <LineChart xs={penaltyMoves.xs} series={penaltyMoves.series} yFmt={v => num(v, 0)} xFmt={v => '$' + v} xLabel="Loss counted for each failed pickup" height={270} yLabel="Bikes moved per night" />
          <div className="figs">
            {penaltyCost.xs.map((x, i) => (
              <div key={x}><span>At ${x}</span><b>{usd(penaltyCost.series[0].values[i]! - penaltyCost.series[1].values[i]!)}</b><small>saved per day with the many-days plan</small></div>
            ))}
          </div>
        </article>

        <article className="card" id="crew">
          <h3>One more bike of crew capacity is worth most when crews are small</h3>
          <p>The top chart shows the average daily cost as the crew is allowed to move more bikes each night. The bottom chart shows how much the plan expects to save by moving one extra bike, on nights when the crew is already at its limit.</p>
          <LineChart xs={crewCost.xs} series={crewCost.series} yFmt={v => usd(v, 0)} xFmt={String} xLabel="Bikes the crew can move per night" height={270} yLabel="Cost per day" />
          <LineChart xs={crewShadow.xs} series={crewShadow.series} yFmt={v => usd(v)} xFmt={String} xLabel="Bikes the crew can move per night" height={190} yLabel="Saving from one more bike" />
        </article>

        <article className="card" id="solvers">
          <h3>The computer finds each night's plan in under a third of a second</h3>
          <p>How long the computer takes to work out one night's plan, using two standard methods for this kind of problem (a linear program). Dual simplex is faster every time. Each row is a different problem size, either the East Bay or a larger San Francisco test, looking back between 1 and 40 days.</p>
          <div className="bars">
            {solverRuns.map(run => (
              <div key={run.region + run.K} className="brow two">
                <span className="bl">{run.region}, {run.K} {run.K === '1' ? 'day' : 'days'}<small>{(run.vars / 1000).toFixed(1)}k unknowns</small></span>
                <div>
                  <div className="track thin"><i style={{ width: logWidth(run.simplex) + '%', background: 'var(--saa)' }} /></div>
                  <div className="track thin"><i style={{ width: logWidth(run.interior) + '%', background: 'var(--oracle)' }} /></div>
                </div>
                <b>{(run.simplex * 1000).toFixed(0)}<small> / {(run.interior * 1000).toFixed(0)} ms</small></b>
              </div>
            ))}
          </div>
          <p className="key"><span><i style={{ background: 'var(--saa)' }} />dual simplex</span><span><i style={{ background: 'var(--oracle)' }} />interior point</span><span>bars use a log scale (ms = milliseconds)</span></p>
        </article>

        <article className="card" id="stations">
          <h3>Where the many-days plan drops bikes on the night shown</h3>
          <p>These are the stations getting bikes on the night of Nov 16 to 17, and how many each one gets. The bar shows how much demand at each station swings from day to day, which is why it gets extra bikes. Click a station to find it on the map.</p>
          <ul className="rank">
            {receiving.map(({ s, n }) => (
              <li key={s.id}>
                <button id={'st-' + s.id} onClick={() => onPick(s.id)} className={selected === s.id ? 'on' : ''}>
                  <span className="nm">{s.name}<small>{s.region} · {s.cap} docks</small></span>
                  <span className="sd" title={'Swings by about ' + s.sdL.toFixed(1) + ' bikes a day'}><i style={{ width: (s.sdL / maxSwing) * 100 + '%' }} /></span>
                  <b>+{n} bikes</b>
                </button>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </>
  )
}
