/** "About this study": the technical names of the models and the limits every plan shares. */
import type { Data } from '../data'
import { usd } from '../format'

export function StudyFooter({ d }: { d: Data }) {
  const { h, kappa, B, p_e, p_f, R_km, K } = d.meta.params
  return (
    <footer className="band foot">
      <h3>About this study</h3>
      <div className="foot-body">
        <p>This is a course project for IEOR 240. Technically, the average-day plan is a minimum-cost network flow model, and the many-days plan is a two-stage stochastic program that treats each of the last {K} similar days as one possible tomorrow. Perfect hindsight uses the same model with the real next day and is only a benchmark.</p>
        <div className="limits">
          <p className="limits-h">Every plan works within the same limits</p>
          <dl className="params">
            <div><dt>Handling a bike</dt><dd>${h} each</dd></div>
            <div><dt>Driving</dt><dd>{usd(kappa)} per bike per km</dd></div>
            <div><dt>Crew capacity</dt><dd>{B} bikes a night</dd></div>
            <div><dt>Failed pickup</dt><dd>${p_e} each</dd></div>
            <div><dt>Failed return</dt><dd>${p_f} each</dd></div>
            <div><dt>Longest move</dt><dd>{R_km} km</dd></div>
          </dl>
        </div>
      </div>
      <p className="src">Data: Bay Wheels trip records, September to November 2026, with station dock counts from the Bay Wheels public feed. Map © OpenStreetMap contributors, served by OpenFreeMap.</p>
    </footer>
  )
}
