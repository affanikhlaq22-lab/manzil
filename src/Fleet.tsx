// Organization bus registry, reports, stop alerts, and the driver's stop monitor.
import { useEffect, useRef, useState } from 'react'
import { busIds, busInfo, put, useHub, type Row } from './hub'
import { accounts, type Account } from './auth'
import { routes } from './transit'

const when = (at: number) => new Date(at).toLocaleString()
const mine = (me: Account) => (x: Row) => me.role === 'Admin' || x.org === me.org

export function Buses({ me }: { me: Account }) {
  const hub = useHub()
  const taken = (id: string) => hub.buses.some((b) => b.id === id && b.status !== 'Removed' && b.org !== me.org)
  const free = busIds().filter((id) => !taken(id))
  const [id, setId] = useState(free[0] || ''), [plate, setPlate] = useState(''), [driver, setDriver] = useState('')
  const clean = plate.trim().toUpperCase()
  const duplicate = hub.buses.some((b) => b.status !== 'Removed' && b.id !== id && b.plate === clean)
  const register = () => {
    put('buses', { id, bus: id, org: me.org!, plate: clean, driver: driver.trim(), status: 'Active', at: Date.now() })
    setPlate('')
    setDriver('')
  }
  return (
    <>
      <div className="box">
        <label>Bus on the map<select value={id} onChange={(e) => setId(e.target.value)}>{free.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Number plate<input value={plate} maxLength={12} placeholder="e.g. JE-4707" onChange={(e) => setPlate(e.target.value)} /></label>
        <label>Current driver<input list="approved" value={driver} maxLength={40} onChange={(e) => setDriver(e.target.value)} /><datalist id="approved">{accounts().filter((a) => a.role === 'Driver' && a.org === me.org && a.status === 'Approved').map((a) => <option key={a.id} value={a.name} />)}</datalist></label>
        {duplicate && <p role="alert">That number plate is already registered.</p>}
        <button className="go" disabled={!id || !clean || !driver.trim() || duplicate} onClick={register}>Register bus</button>
      </div>
      <h3>All your buses</h3>
      {busIds().filter((x) => busInfo(x, hub).org === me.org).map((x) => {
        const info = busInfo(x, hub), route = routes.find((t) => t.id === x.split(' ')[0])
        const stop = hub.stops.find((t) => t.bus === x && t.status !== 'Cleared')
        const reviews = hub.reviews.filter((t) => t.bus === x)
        const reg = hub.buses.find((b) => b.id === x && b.status !== 'Removed')
        return (
          <div className="box" key={x}>
            <div className="row"><h3>{info.plate}</h3><span className="tag">{stop ? 'Stopped' : 'Running'}</span></div>
            <p>{x} · {route?.from} to {route?.to}</p>
            <p className="dim">Driver: {info.driver}{info.registered ? '' : ' (sample)'}</p>
            {stop && <p>Reason: {stop.reason || 'not given yet'}</p>}
            <p className="dim">{reviews.length ? '★ ' + (reviews.reduce((t, y) => t + (y.stars || 0), 0) / reviews.length).toFixed(1) + ' from ' + reviews.length : 'No reviews yet'}</p>
            {reg && <button onClick={() => put('buses', { ...reg, status: 'Removed' })}>Remove registration</button>}
          </div>
        )
      })}
    </>
  )
}
export function Reports({ me }: { me: Account }) {
  const list = useHub().reports.filter(mine(me))
  if (!list.length) return <p className="dim">No reports.</p>
  return <>{list.map((x) => (
    <div className="box" key={x.id}>
      <div className="row"><h3>{x.kind}</h3><span className="tag">{x.status}</span></div>
      <p className="dim">{x.plate} · {x.bus} · Driver {x.driver} · {when(x.at)}</p>
      {x.details && <p>{x.details}</p>}
      <div className="row">{['Under review', 'Resolved', 'Dismissed'].map((s) => <button key={s} aria-pressed={x.status === s} onClick={() => put('reports', { ...x, status: s })}>{s}</button>)}</div>
    </div>
  ))}</>
}
export function StopAlerts({ me }: { me: Account }) {
  const list = useHub().stops.filter(mine(me))
  if (!list.length) return <p className="dim">No stopped buses.</p>
  return <>{list.map((x) => (
    <div className="box" key={x.id}>
      <div className="row"><h3>{x.plate}</h3><span className="tag">{x.status}</span></div>
      <p>{x.reason || 'No reason given yet'}</p>
      <p className="dim">{x.bus} · Driver {x.driver} · {when(x.at)}</p>
    </div>
  ))}</>
}

const LIMIT = 180 // seconds
const metres = (a: GeolocationCoordinates, b: GeolocationCoordinates) =>
  Math.hypot((a.latitude - b.latitude) * 111320, (a.longitude - b.longitude) * 101000)

export function Trip({ me, visible, onLog }: { me: Account; visible: boolean; onLog: (title: string) => void }) {
  const hub = useHub()
  const own = busIds().filter((x) => busInfo(x, hub).org === me.org)
  const [id, setId] = useState(own[0] || '')
  const [quick, setQuick] = useState(false)
  const limit = quick ? 10 : LIMIT
  const [on, setOn] = useState(false), [gps, setGps] = useState(false)
  const [since, setSince] = useState<number>(), [now, setNow] = useState(Date.now())
  const [alert, setAlert] = useState<Row>()
  const anchor = useRef<GeolocationCoordinates | undefined>(undefined), audio = useRef<AudioContext | undefined>(undefined), asked = useRef(false), live = useRef<Row | undefined>(undefined)
  live.current = alert
  const info = busInfo(id, hub)

  const moving = () => {
    asked.current = false
    setSince(undefined)
    if (live.current) put('stops', { ...live.current, status: 'Cleared' })
    live.current = undefined
    setAlert(undefined)
  }
  const ring = () => {
    asked.current = true
    const row: Row = { id: id + '|' + Date.now(), bus: id, org: info.org, plate: info.plate, driver: info.driver, at: Date.now(), status: 'Waiting' }
    put('stops', row)
    setAlert(row)
  }
  useEffect(() => {
    if (!on) return
    const tick = setInterval(() => setNow(Date.now()), 1000)
    let watch: number | undefined
    navigator.geolocation && (watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (coords.accuracy > 60) return
        setGps(true)
        if (!anchor.current || metres(anchor.current, coords) > 30) {
          const first = !anchor.current
          anchor.current = coords
          if (!first) { moving(); setSince(Date.now()) }
        }
      },
      () => setGps(false),
      { enableHighAccuracy: true },
    ))
    return () => {
      clearInterval(tick)
      if (watch !== undefined) navigator.geolocation.clearWatch(watch)
    }
  }, [on])
  useEffect(() => {
    if (on && since && !asked.current && now - since >= limit * 1000) ring()
  }, [now, since, on])
  // Buzz every 3 seconds until the driver answers.
  const waiting = alert?.status === 'Waiting'
  useEffect(() => {
    if (!waiting) return
    const buzz = () => {
      navigator.vibrate?.([600, 200, 600])
      const c = audio.current
      if (!c) return
      const o = c.createOscillator()
      o.type = 'square'
      o.frequency.value = 880
      o.connect(c.destination)
      o.start()
      o.stop(c.currentTime + 0.6)
    }
    buzz()
    const t = setInterval(buzz, 3000)
    return () => { clearInterval(t); navigator.vibrate?.(0) }
  }, [waiting])

  const start = () => {
    audio.current ||= new AudioContext()
    anchor.current = undefined
    setOn(true)
    setNow(Date.now())
    setSince(Date.now()) // automatic: the clock starts by itself and movement resets it
    asked.current = false
    onLog('Started ' + id)
  }
  const end = () => {
    moving()
    setOn(false)
    setGps(false)
    onLog('Ended ' + id)
  }
  const answer = (reason: string) => {
    const row = { ...alert!, reason, status: 'Answered' }
    put('stops', row)
    setAlert(row)
  }
  if (!own.length) return visible ? <p className="dim">{me.org} has no buses yet. Ask your organization to register one.</p> : null
  const sec = since ? Math.floor((now - since) / 1000) : 0
  return (
    <>
      {waiting && (
        <div className="buzzer" role="alertdialog" aria-label="Why is the bus stopped?">
          <h2>Why is the bus stopped?</h2>
          <p>{info.plate} has been standing still.</p>
          {['Traffic', 'Car breakdown', 'Passenger issue', 'Other'].map((x) => <button key={x} onClick={() => answer(x)}>{x}</button>)}
        </div>
      )}
      {visible && (
        <div className="box center">
          <div className={'dial ' + (on ? 'on' : '')}>{on ? (since ? Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : 'On trip') : 'Off duty'}</div>
          <label>Your bus<select disabled={on} value={id} onChange={(e) => setId(e.target.value)}>{own.map((x) => <option key={x} value={x}>{x} · {busInfo(x, hub).plate}</option>)}</select></label>
          <label className="agree"><input type="checkbox" disabled={on} checked={quick} onChange={(e) => setQuick(e.target.checked)} /><span>Demo: alert after 10 seconds instead of 3 minutes</span></label>
          <button className="go" onClick={on ? end : start}>{on ? 'End trip' : 'Start trip'}</button>
          {on && (
            <>
              <button onClick={() => (since ? moving() : setSince(Date.now()))}>{since ? 'Bus is moving' : 'Bus has stopped'}</button>
              <button onClick={ring}>Test the buzzer now</button>
              {alert?.reason && <p>Reason sent: {alert.reason}</p>}
              {alert?.reason === 'Car breakdown' && <a className="rcLink" href="#rescue">Open Rescue Clock</a>}
              <p className="dim">{gps ? 'Alert is automatic. GPS resets the clock when you move.' : 'Alert is automatic. No GPS yet, so tap "Bus is moving" when you drive.'} Keep this page open.</p>
            </>
          )}
        </div>
      )}
    </>
  )
}
