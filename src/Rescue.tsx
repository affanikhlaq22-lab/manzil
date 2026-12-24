import { useEffect, useState } from 'react'
import * as R from './rescue'
import './rescue.css'

type Role = 'rider' | 'dispatcher'
const KEY = 'manzil-rescue'
let skew = 0 // difference between this phone's clock and the server's
const clockNow = () => Date.now() + skew
// Ask the server for an AI reading; keep only well formed fields.
async function aiRead(text: string): Promise<R.Report | null> {
  try {
    const res = await fetch('/api/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(9000) })
    if (res.status !== 200) return null
    const x = await res.json()
    return {
      van: /^van \d+$/i.test(x.van) ? 'Van ' + x.van.match(/\d+/)[0] : undefined,
      count: Number.isInteger(x.count) && x.count > 0 && x.count < 200 ? x.count : undefined,
      problem: typeof x.problem === 'string' ? x.problem.slice(0, 60) : undefined,
      place: typeof x.place === 'string' ? x.place.slice(0, 60) : undefined,
    }
  } catch { return null }
}
const load = (): R.State => {
  try { return JSON.parse(localStorage.getItem(KEY)!) || R.empty } catch { return R.empty }
}
function useShared() {
  const [s, set] = useState(load)
  const [linked, setLinked] = useState(false)
  const keep = (n: R.State) => {
    set(n)
    try { localStorage.setItem(KEY, JSON.stringify(n)) } catch {}
  }
  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch('/api/rescue')
        if (!res.headers.get('content-type')?.includes('json')) throw 0
        const n = await res.json()
        const server = Number(res.headers.get('x-now'))
        if (server) skew = server - Date.now()
        setLinked(true)
        keep(n || R.empty)
      } catch { setLinked(false); set(load()) }
    }
    poll()
    const t = setInterval(poll, 1000)
    return () => clearInterval(t)
  }, [])
  const save = (n: R.State) => {
    keep(n)
    fetch('/api/rescue', { method: 'POST', body: JSON.stringify(n) }).catch(() => {})
  }
  return [s, save, linked] as const
}
export function Rescue() {
  const [role, setRole] = useState<Role | null>(() => sessionStorage.getItem('role') as Role | null)
  const [s, save, linked] = useShared()
  const [now, setNow] = useState(clockNow)
  const [busy, setBusy] = useState(false), [reader, setReader] = useState('')
  const [text, setText] = useState('Van 7 kharab hai, 12 log wait kar rahe hain.')
  useEffect(() => {
    const t = setInterval(() => setNow(clockNow()), 500)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    const n = R.expire(s, now)
    if (n !== s) save(n)
  }, [now, s])
  const login = (r: Role | null) => {
    r ? sessionStorage.setItem('role', r) : sessionStorage.removeItem('role')
    setRole(r)
  }
  const sec = s.started ? Math.max(0, Math.floor(((s.stopped || now) - s.started) / 1000)) : 0
  const clock = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0')
  if (!role)
    return (
      <div className="rc"><div className="card">
        <h1>Rescue Clock</h1>
        <p>Fictional incident. Demo sign-in, no real accounts.</p>
        <button className="go" onClick={() => login('rider')}>Continue as rider</button>
        <button onClick={() => login('dispatcher')}>Continue as dispatcher</button>
        <a href="#">Back to map</a>
      </div></div>
    )
  const need = R.missing(s.report)
  const send = async () => {
    const at = clockNow(), message = text
    setBusy(true)
    const ai = await aiRead(message)
    setReader(ai ? 'Read by AI' : 'Read by built in rules')
    save(R.submit(message, at, s, ai || {}))
    setText('')
    setBusy(false)
  }
  return (
    <div className="rc">
      <nav><a href="#">Manzil</a><span>{role} · {linked ? 'phones linked' : 'this browser only'}</span><button onClick={() => login(null)}>Sign out</button></nav>
      <div className={'clock ' + s.status}><b>{clock}</b><span>{s.status === 'idle' ? 'ready' : s.status}</span></div>
      <ol>{['Reported', 'Checked', 'Assigned', 'Arrived'].map((x, i) => (
        <li key={x} className={i < ['idle', 'details', 'review', 'assigned', 'arrived'].indexOf(s.status) ? 'done' : ''}>{x}</li>
      ))}</ol>
      {(s.status === 'idle' || s.status === 'details') && (role === 'rider' ? (
        <div className="card">
          <label htmlFor="msg">{s.status === 'idle' ? 'What happened?' : need[0] === 'place' ? 'Van kahan khari hai? (e.g. near Numaish)' : need[0] === 'count' ? 'Kitne log hain? (e.g. 12 log)' : need[0] === 'van' ? 'Which van? (e.g. Van 7)' : 'What is wrong? (e.g. kharab)'}</label>
          <textarea id="msg" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="go" disabled={!text.trim() || busy} onClick={send}>{busy ? 'Reading' : 'Send'}</button>
        </div>
      ) : <div className="card">Waiting for a complete report.</div>)}
      {s.report.van && (
        <div className="card"><h2>Extracted report</h2>
          <p>{s.report.van} · {s.report.count ?? '?'} waiting · {s.report.problem || '?'} · {s.report.place || 'location missing'}</p>{reader && <small>{reader}</small>}</div>
      )}
      {role === 'dispatcher' && s.status === 'review' && (
        <>
          <p>Availability expires in {Math.max(0, Math.ceil((s.expires! - now) / 1000))} s</p>
          {R.vans.map((v) => {
            const why = R.check(v, s.report)
            return (
              <div key={v.id} className={'card van ' + (why.length ? 'no' : '')}>
                <h2>{v.id} · {v.seats} seats</h2>
                <p>{why.join(' · ') || 'Passes all rules'}</p>
                {!why.length && <button className="go" onClick={() => save({ ...s, status: 'assigned', van: v.id })}>Approve</button>}
              </div>
            )
          })}
          <button onClick={() => save({ ...s, expires: clockNow() })}>Demo: expire availability</button>
        </>
      )}
      {role === 'rider' && s.status === 'review' && <div className="card">Dispatcher is checking the options.</div>}
      {s.status === 'assigned' && (
        <div className="card"><h2>{s.van} is assigned</h2>
          <p>Updated plan: {s.van}, {R.vans.find((v) => v.id === s.van)?.seats} seats, for {s.report.count} people at {s.report.place}.</p>
          <p>The clock is still running. It stops only when arrival is confirmed.</p>
          {role === 'rider'
            ? <button className="go" onClick={() => save({ ...s, status: 'arrived', stopped: clockNow() })}>Confirm arrival</button>
            : <button onClick={() => save({ ...s, status: 'unresolved', reason: s.van + ' became unavailable' })}>Replacement fell through</button>}
        </div>
      )}
      {s.status === 'arrived' && <div className="card"><h2>Resolved</h2><p>{s.van} arrived. Total time {clock}.</p></div>}
      {s.status === 'unresolved' && (
        <div className="card"><h2>Unresolved</h2><p>{s.reason}</p>
          <textarea readOnly aria-label="Escalation draft" value={R.escalation(s)} /><p>Draft only. Nothing is sent.</p>
        </div>
      )}
      {s.status !== 'idle' && <button onClick={() => { save(R.empty); setText('Van 7 kharab hai, 12 log wait kar rahe hain.') }}>Reset demo</button>}
    </div>
  )
}
