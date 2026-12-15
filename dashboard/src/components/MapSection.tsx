/** The sidebar of map controls and legend, next to the map itself. */
import { lazy, Suspense, type CSSProperties, type Ref } from 'react'
import { IDLE, PLANS, POLICY, SEND, type Data, type Plan } from '../data'
import type { Metric } from '../MapView'
import { Bike } from './Bike'

const MapView = lazy(() => import('../MapView'))

type Props = {
  d: Data
  plan: Plan; setPlan: (p: Plan) => void
  metric: Metric; setMetric: (m: Metric) => void
  selected: string | null; setSelected: (id: string | null) => void
  ref: Ref<HTMLElement>
}

export function MapSection({ d, plan, setPlan, metric, setMetric, selected, setSelected, ref }: Props) {
  const moves = d.moves[plan]
  const moved = moves.reduce((total, m) => total + m.n, 0)
  return (
    <header ref={ref} className="hero">
      <aside className="side">
        <section className="block" aria-labelledby="map-h">
          <h2 id="map-h">The map: overnight moves, Nov 16 to 17</h2>
          <div className="seg" role="radiogroup" aria-label="Which plan the map shows">
            {PLANS.map(p => (
              <button key={p} id={'plan-' + p} role="radio" aria-checked={plan === p} className={plan === p ? 'on' : ''}
                style={{ '--c': POLICY[p].color } as CSSProperties} onClick={() => setPlan(p)}>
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
          <MapView stations={d.stations} moves={moves} policy={plan} metric={metric} selected={selected} onSelect={setSelected} />
        </Suspense>
      </div>
    </header>
  )
}
