/** Title bar, the question and finding with the cost chart, and the three-step background. */
import type { Stats } from '../analysis'
import { POLICIES, POLICY, type Data } from '../data'
import { shortDate, usd } from '../format'

export function Intro({ d, stats }: { d: Data; stats: Stats }) {
  const { cost, vss, evpi } = stats
  const period = `${shortDate(d.meta.test_start)} to ${shortDate(d.meta.test_end)}`
  return (
    <>
      <div className="topbar">
        <span className="brand">Bay Wheels</span>
        <span className="meta">IEOR 240 course project · East Bay · {period}, 2026</span>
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
            <h2 id="cost-h">Average cost per day, {period}</h2>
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
    </>
  )
}
