import { useState } from 'react'
import { busType } from './busTypes'
import { useList } from './api'
import { busInfo, put, useHub } from './hub'
import { account } from './auth'
import type { Vehicle } from './transit'

const time = (min: number) => new Date(Date.now() + min * 60000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const kinds = ['Verbal harassment', 'Physical harassment', 'Staring, filming or following', 'Harassment by bus staff', 'Other']

export function BusSheet({ v, tracking, onTrack, onRoute }: { v: Vehicle; tracking: boolean; onTrack: () => void; onRoute: () => void }) {
  const hub = useHub()
  const info = busInfo(v.id, hub)
  const type = busType(v.route.id)
  const me = account()
  const follows = useList('follows')
  const followed = follows.rows.some((x) => x.title === info.org)
  const follow = () => {
    const row = follows.rows.find((x) => x.title === info.org)
    row ? follows.remove(row.id) : follows.add(info.org)
  }
  const [form, setForm] = useState<'' | 'report' | 'review'>('')
  const [kind, setKind] = useState(kinds[0]), [details, setDetails] = useState(''), [stars, setStars] = useState(0)
  const [sent, setSent] = useState('')
  const reviews = hub.reviews.filter((x) => x.bus === v.id)
  const average = reviews.reduce((t, x) => t + (x.stars || 0), 0) / (reviews.length || 1)
  const stop = hub.stops.find((x) => x.bus === v.id && x.status !== 'Cleared')
  const open = (f: typeof form) => { setForm(form === f ? '' : f); setDetails(''); setSent('') }
  const base = () => ({ bus: v.id, org: info.org, at: Date.now(), plate: info.plate })
  const submit = () => {
    if (form === 'report') {
      put('reports', { ...base(), id: crypto.randomUUID?.() || String(Date.now()), kind, details, driver: info.driver, status: 'Submitted' })
      setSent('Report sent to ' + info.org + ' and the admin. Your name is not attached.')
    } else if (me) {
      put('reviews', { ...base(), id: v.id + '|' + me.id, stars, details })
      setSent('Thank you. Your review is saved.')
    }
    setForm('')
    setDetails('')
  }
  return (
    <div className="sheet" key={v.id}>
      <div className="hero">
        <div>
          <h3>{info.plate}</h3>
          <p>{type.name} · {reviews.length ? '★ ' + average.toFixed(1) + ' (' + reviews.length + ')' : 'No reviews yet'}</p>
        </div>
        <img alt="" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(type.art)} />
      </div>
      {stop && <p className="stopped" role="status">Bus stopped{stop.reason ? ': ' + stop.reason : '. Waiting for the driver to give a reason.'}</p>}
      <div className="box">
        <p><span>{v.next.name}<small>{v.eta ? 'Next station, arriving in ' + v.eta + ' min' : 'Next station, arriving now'}</small></span><b>{time(v.eta)}</b></p>
        <p><span>{v.destination}<small>{v.route.id} destination</small></span></p>
      </div>
      <div className="box">
        <p><span>{info.driver}<small>Current driver</small></span></p>
        <p><span>{info.plate}<small>Number plate</small></span></p>
        <p><span>{info.org}<small>Operator</small></span><button onClick={follow}>{followed ? 'Following' : 'Follow'}</button></p>
        <p><span>{v.occupancy}<small>{v.status} · {v.id}</small></span></p>
      </div>
      <button className="primary" onClick={onTrack}>{tracking ? 'Stop tracking' : 'Track bus'}</button>
      <div className="pair">
        <button className="ajrak" aria-expanded={form === 'report'} onClick={() => open('report')}>Report harassment</button>
        <button aria-expanded={form === 'review'} onClick={() => open('review')}>Rate this ride</button>
      </div>
      {form === 'report' && (
        <div className="box form">
          <p className="urgent"><span>In danger now? <a href="tel:15">Call police on 15</a></span></p>
          <select aria-label="Type of harassment" value={kind} onChange={(e) => setKind(e.target.value)}>{kinds.map((x) => <option key={x}>{x}</option>)}</select>
          <textarea aria-label="What happened" placeholder="What happened? (optional)" maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} />
          <button className="ajrak" onClick={submit}>Send report</button>
        </div>
      )}
      {form === 'review' && (me?.role === 'Passenger' ? (
        <div className="box form">
          <div className="stars" role="radiogroup" aria-label="Stars">
            {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={stars === n} aria-label={n + ' stars'} onClick={() => setStars(n)}>{n <= stars ? '★' : '☆'}</button>)}
          </div>
          <textarea aria-label="Your review" placeholder="How was the bus? (optional)" maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} />
          <button disabled={!stars} onClick={submit}>Send review</button>
        </div>
      ) : <p><a href="#app">Sign in as a passenger</a> to rate this ride.</p>)}
      {sent && <p role="status">{sent}</p>}
      {reviews.filter((x) => x.details).slice(0, 3).map((x) => <p key={x.id}>{'★'.repeat(x.stars || 0)} {x.details}</p>)}
      <button className="link" onClick={onRoute}>View {v.route.id} route</button>
      <small>{info.registered ? 'Registered by the operator.' : 'Demo placeholder until the operator registers this bus.'} Positions and times are simulated.</small>
    </div>
  )
}
