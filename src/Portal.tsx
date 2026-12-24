import { useState } from 'react'
import { useList } from './api'
import { routes } from './transit'
import { useHub } from './hub'
import { account, signOut, type Account } from './auth'
import { Login, Applications } from './Auth'
import { Buses, Reports, StopAlerts, Trip } from './Fleet'
import { Ranking } from './Ranking'
import './portal.css'

const menus: Record<string, string[]> = {
  Passenger: ['Plan', 'Organizations', 'Rankings', 'Alerts', 'Offers', 'Safety', 'Profile'],
  Driver: ['Trip', 'History', 'Profile'],
  Organization: ['Buses', 'Drivers', 'Overview', 'Reports', 'Stops', 'Rankings', 'Announce', 'Campaigns', 'Profile'],
  Admin: ['Applications', 'Overview', 'Reports', 'Stops', 'Rankings', 'Profile'],
}

function List({ name, fields, actions = {}, status = '', empty = 'Nothing here yet.' }: { name: string; fields?: string[]; actions?: Record<string, string>; status?: string; empty?: string }) {
  const list = useList(name), audit = useList('audit')
  const [a, setA] = useState(''), [b, setB] = useState('')
  return (
    <>
      {fields && (
        <div className="box">
          <input aria-label={fields[0]} placeholder={fields[0]} value={a} onChange={(e) => setA(e.target.value)} />
          <input aria-label={fields[1]} placeholder={fields[1]} value={b} onChange={(e) => setB(e.target.value)} />
          <button className="go" disabled={!a.trim()} onClick={() => { list.add(a, b, status); setA(''); setB('') }}>Add</button>
        </div>
      )}
      {!list.rows.length && <p className="dim">{empty}</p>}
      {list.rows.map((x) => (
        <div className="box" key={x.id}>
          <div className="row"><h3>{x.title}</h3>{x.status && <span className="tag">{x.status}</span>}</div>
          {x.note && <p className="dim">{x.note}</p>}
          <div className="row">
            {Object.entries(actions).map(([label, to]) => (
              <button key={label} aria-pressed={x.status === to} onClick={() => { if (to) list.set(x.id, to); else list.remove(x.id); audit.add(label + ': ' + x.title, new Date().toLocaleString()) }}>{label}</button>
            ))}
          </div>
        </div>
      ))}
    </>
  )
}
function Follow() {
  const orgs = useList('orgs'), follows = useList('follows')
  return <>{orgs.rows.filter((o) => o.status === 'Approved').map((o) => {
    const row = follows.rows.find((x) => x.title === o.title)
    return <div className="box" key={o.id}><h3>{o.title}</h3><p className="dim">{o.note}</p><button aria-pressed={!!row} onClick={() => (row ? follows.remove(row.id) : follows.add(o.title))}>{row ? 'Following' : 'Follow'}</button></div>
  })}</>
}
function Plan() {
  const stops = [...new Set(routes.flatMap((r) => r.stops.map((s) => s.name)))].sort()
  const [from, setFrom] = useState(stops[0]), [to, setTo] = useState(stops[1])
  const found = routes.filter((r) => [from, to].every((n) => r.stops.some((s) => s.name === n)))
  const pick = (label: string, v: string, set: (v: string) => void) => (
    <label>{label}<select value={v} onChange={(e) => set(e.target.value)}>{stops.map((s) => <option key={s}>{s}</option>)}</select></label>
  )
  return (
    <>
      <div className="box">{pick('From', from, setFrom)}{pick('To', to, setTo)}<button onClick={() => { setFrom(to); setTo(from) }}>Swap</button></div>
      {from === to ? <p className="dim">Choose two different stops.</p> : found.length ? found.map((r) => {
        const m = (n: string) => r.stops.find((s) => s.name === n)!.m
        return <div className="box" key={r.id}><h3>Take {r.id}</h3><p className="dim">About {Math.ceil(Math.abs(m(to) - m(from)) / 450)} min on board · direct · demo estimate</p></div>
      }) : <p className="dim">No direct demo route. Transfers are not supported yet.</p>}
    </>
  )
}
function Overview({ me }: { me: Account }) {
  const hub = useHub(), own = (x: { org: string }) => me.role === 'Admin' || x.org === me.org
  const data = {
    Buses: hub.buses.filter((x) => own(x) && x.status !== 'Removed').length,
    Reports: hub.reports.filter(own).length,
    'Stop alerts': hub.stops.filter(own).length,
    Reviews: hub.reviews.filter(own).length,
  }
  return <div className="grid">{Object.entries(data).map(([k, v]) => <div className="box" key={k}><strong>{v}</strong><span className="dim">{k}</span></div>)}</div>
}
function Page({ page, me, out }: { page: string; me: Account; out: () => void }) {
  const role = me.role
  switch (page) {
    case 'Plan': return <Plan />
    case 'History': return <List name="trips" empty="No trips yet." />
    case 'Occupancy': return <List name="vehicles" actions={{ 'Seats free': 'Seats available', Busy: 'Moderately busy', Full: 'Crowded' }} />
    case 'Requests': return <List name="help" actions={{ Acknowledge: 'Acknowledged', Resolve: 'Resolved' }} />
    case 'Overview': return <Overview me={me} />
    case 'Organizations': return <Follow />
    case 'Applications': return <><Applications me={me} role="Organization" /><h3>Drivers</h3><Applications me={me} role="Driver" /></>
    case 'Drivers': return <Applications me={me} role="Driver" />
    case 'Buses': return <Buses me={me} />
    case 'Reports': return <Reports me={me} />
    case 'Stops': return <StopAlerts me={me} />
    case 'Rankings': return <Ranking />
    case 'Alerts': return <List name="news" actions={{ 'Mark read': 'Read', Clear: '' }} empty="No alerts." />
    case 'Announce': return <List name="news" fields={['Title', 'Message and routes']} status="Unread" actions={{ Delete: '' }} />
    case 'Offers': return <List name="offers" actions={{ Claim: 'Claimed (demo)' }} />
    case 'Campaigns': return <List name="campaigns" fields={['Campaign name', 'Discount, dates, limit']} status="Draft" actions={{ Publish: 'Live', End: 'Ended' }} />
    case 'Safety': return <><p className="dim">Contacts stay on this device and nothing is sent to them. In an emergency call police on 15.</p><List name="contacts" fields={['Contact name', 'Phone number']} actions={{ Remove: '' }} /></>
    case 'Settings': return <List name="settings" fields={['Setting', 'Value, e.g. stale after 30 s']} actions={{ Remove: '' }} />
    case 'Audit': return <List name="audit" empty="No activity yet." />
    case 'Trip': return null
    default: return (
      <div className="box"><h3>{me.name}</h3><p className="dim">{me.email}{me.phone ? ' · ' + me.phone : ''}{me.cnic ? ' · CNIC ending ' + me.cnic.slice(-3) : ''}</p><p className="dim">{role}{me.org ? ' · ' + me.org : ''} · demo account</p>
        <button onClick={out}>Sign out</button>
        <button onClick={() => { Object.keys(localStorage).filter((k) => k.startsWith('manzil')).forEach((k) => localStorage.removeItem(k)); indexedDB.deleteDatabase('manzil-docs'); out() }}>Delete my demo data</button>
      </div>
    )
  }
}
function Waiting({ me, refresh, out }: { me: Account; refresh: () => void; out: () => void }) {
  const rejected = me.status === 'Rejected'
  return (
    <div className="box center">
      <div className={'dial ' + (rejected ? '' : 'on')}>{rejected ? 'Rejected' : 'In review'}</div>
      <p>{rejected ? 'Your application was not approved.' : me.role === 'Driver' ? me.org + ' is checking your details. You can drive once they approve you.' : 'The Manzil team is checking your documents.'}</p>
      {!rejected && <button className="go" onClick={refresh}>Check again</button>}
      <button onClick={out}>Sign out</button>
    </div>
  )
}
export function Portal() {
  const [me, setMe] = useState(account), [page, setPage] = useState('')
  const trips = useList('trips')
  const refresh = () => { setMe(account()); setPage('') }
  const out = () => { signOut(); refresh() }
  const current = page || (me ? menus[me.role][0] : '')
  return (
    <div className="portal">
      <header><a href="#">← Map</a><b>Manzil</b><span className="tag">{me ? me.role : 'Demo'}</span></header>
      {!me ? <Login done={refresh} /> : me.status !== 'Approved' ? <Waiting me={me} refresh={() => setMe(account())} out={out} /> : (
        <>
          <nav>{menus[me.role].map((p) => <button key={p} aria-pressed={p === current} onClick={() => setPage(p)}>{p}</button>)}</nav>
          <section key={current}><h2>{current}</h2><Page page={current} me={me} out={out} /></section>
          {me.role === 'Driver' && <Trip me={me} visible={current === 'Trip'} onLog={(t) => trips.add(t, new Date().toLocaleString())} />}
        </>
      )}
    </div>
  )
}
