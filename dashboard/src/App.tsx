/** Loads data.json, works out the figures once, and lays out the page sections. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { analyse } from './analysis'
import { Explainer } from './components/Explainer'
import { Intro } from './components/Intro'
import { MapSection } from './components/MapSection'
import { Results } from './components/Results'
import { StudyFooter } from './components/StudyFooter'
import { loadData, type Data, type Plan } from './data'
import type { Metric } from './MapView'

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
  const stats = useMemo(() => analyse(d), [d])
  const [plan, setPlan] = useState<Plan>('saa')
  const [metric, setMetric] = useState<Metric>('cap')
  const [selected, setSelected] = useState<string | null>(null)
  const mapRef = useRef<HTMLElement>(null)

  /** Select a station from the list below and scroll up to show it on the map. */
  const showOnMap = (stationId: string) => {
    setSelected(stationId)
    mapRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <Intro d={d} stats={stats} />
      <MapSection ref={mapRef} d={d} plan={plan} setPlan={setPlan} metric={metric} setMetric={setMetric}
        selected={selected} setSelected={setSelected} />
      <main>
        <Explainer d={d} />
        <Results d={d} stats={stats} selected={selected} onPick={showOnMap} />
        <StudyFooter d={d} />
      </main>
    </>
  )
}
