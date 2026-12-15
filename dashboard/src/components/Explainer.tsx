/** "How to read this page": the four plans, what counts as a cost, and how the test works. */
import { POLICIES, POLICY, type Data } from '../data'
import { shortDate, usd } from '../format'

export function Explainer({ d }: { d: Data }) {
  const { h, kappa, p_e, p_f } = d.meta.params
  return (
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
            <div><dt><i className="seg-move" />Moving bikes</dt><dd>${h} to handle each bike, plus {usd(kappa)} per bike for every kilometre driven.</dd></div>
            <div><dt><i className="seg-pick" />Failed pickup</dt><dd>A rider shows up and there are no bikes. We count each one as a ${p_e} loss.</dd></div>
            <div><dt><i className="seg-ret" />Failed return</dt><dd>A rider shows up to return a bike and every dock is full. We count each one as a ${p_f} loss.</dd></div>
          </dl>
          <p className="aside">These dollar amounts are our own estimates for the study, not Bay Wheels' actual figures.</p>
        </article>
      </div>
      <ol className="steps" aria-label="How each plan was tested">
        <li><b>Plan the night</b><span>Each evening from {shortDate(d.meta.test_start)} to {shortDate(d.meta.test_end)}, each approach picks its moves using only what happened on earlier days. Weekdays are compared with weekdays and weekends with weekends.</span></li>
        <li><b>Replay the next day</b><span>We replay the next day's real rides in order, starting from wherever each plan left the bikes.</span></li>
        <li><b>Add up the cost</b><span>We count every failed pickup and return, plus the cost of the moves. The next night starts from wherever the bikes ended up.</span></li>
      </ol>
    </section>
  )
}
