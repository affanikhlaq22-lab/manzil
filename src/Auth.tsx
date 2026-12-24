import { useState } from 'react'
import { accounts, decide, downloadRecord, needed, openFile, orgOptions, signIn, signInTeam, signUp, type Account, type Role } from './auth'
import { orgNames } from './hub'
import { useLight } from './theme'

const types: [Role, string][] = [['Passenger', 'I ride the bus'], ['Driver', 'I drive a bus'], ['Organization', 'I run buses']]

export function Login({ done }: { done: () => void }) {
  const light = useLight()
  const [isNew, setNew] = useState(true), [role, setRole] = useState<Role>('Passenger')
  const [f, set] = useState({ name: '', email: '', phone: '+92 ', cnic: '', org: '', password: '' })
  const [files, setFiles] = useState<Record<string, File>>({})
  const [agree, setAgree] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const docs = needed[role] || []
  const digits = f.cnic.replace(/\D/g, '').slice(0, 13)
  const cnic = [digits.slice(0, 5), digits.slice(5, 12), digits.slice(12)].filter(Boolean).join('-')
  const email = /^\S+@\S+\.\S+$/.test(f.email.trim())
  const ready = isNew
    ? email && f.password.length >= 8 && f.name.trim() && digits.length === 13 && f.phone.replace(/\D/g, '').length === 12 && (role === 'Passenger' || (f.org.trim() && agree && docs.every(([k, , must]) => !must || files[k])))
    : email && f.password
  const field = (key: keyof typeof f, label: string, props: object = {}) => (
    <label>{label}<input value={f[key]} maxLength={80} onChange={(e) => set({ ...f, [key]: e.target.value })} {...props} /></label>
  )
  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      if (isNew) await signUp({ role, name: f.name.trim(), email: f.email, phone: f.phone, cnic, org: role === 'Passenger' ? undefined : f.org.trim() }, f.password, files)
      else await signIn(f.email, f.password)
      done()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try a smaller file.')
    }
    setBusy(false)
  }
  return (
    <div className="box login">
      <img src={'/brand/Karachi-Bus-Ajrak-' + (light ? 'Light' : 'Dark') + '.svg'} alt="" />
      <h1>Manzil <span lang="ur">منزل</span></h1>
      <p className="dim">Know your bus. Know your way.</p>
      <div className="seg">
        <button aria-pressed={isNew} onClick={() => { setNew(true); setError('') }}>Sign up</button>
        <button aria-pressed={!isNew} onClick={() => { setNew(false); setError('') }}>Sign in</button>
      </div>
      {isNew && <div className="seg">{types.map(([r, text]) => <button key={r} aria-pressed={role === r} onClick={() => { setRole(r); setFiles({}); setAgree(false) }}>{text}</button>)}</div>}
      {isNew && field('name', 'Full name')}
      {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
      {isNew && field('phone', 'Phone number', { inputMode: 'tel' })}
      {isNew && <label>CNIC number<input inputMode="numeric" placeholder="42101-1234567-1" value={cnic} onChange={(e) => set({ ...f, cnic: e.target.value })} /></label>}
      {isNew && role === 'Organization' && field('org', 'Organization or company name')}
      {isNew && role === 'Driver' && <label>Your organization<select value={f.org} onChange={(e) => set({ ...f, org: e.target.value })}><option value="">Choose</option>{orgOptions(orgNames).map((o) => <option key={o}>{o}</option>)}</select></label>}
      {field('password', isNew ? 'Password (8 characters or more)' : 'Password', { type: 'password', autoComplete: isNew ? 'new-password' : 'current-password' })}
      {isNew && docs.map(([key, label, must]) => (
        <label className={'upload ' + (files[key] ? 'done' : '')} key={key}>
          <span>{label}{must ? '' : ' (optional)'}<small>{files[key]?.name || 'Tap to take a photo or choose a file'}</small></span>
          <b>{files[key] ? '✓' : '+'}</b>
          <input type="file" accept="image/*,application/pdf" onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            if (file.size > 5e6) return setError(label + ' is over 5 MB.')
            setError('')
            setFiles((x) => ({ ...x, [key]: file }))
          }} />
        </label>
      ))}
      {isNew && role !== 'Passenger' && <label className="agree"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>These documents are genuine. Manzil may give them to the police or a court in a fraud complaint.</span></label>}
      {isNew && role !== 'Passenger' && <p className="dim">Demo: use sample files, not real documents.</p>}
      {error && <p role="alert">{error}</p>}
      <button className="go" disabled={!ready || busy} onClick={submit}>{busy ? 'Saving' : !isNew ? 'Sign in' : role === 'Passenger' ? 'Create account' : 'Send for review'}</button>
      <button className="quiet" onClick={() => { signInTeam(); done() }}>Manzil team review (demo)</button>
    </div>
  )
}

export function Applications({ me, role }: { me: Account; role: Role }) {
  const [, redraw] = useState(0)
  const list = accounts().filter((a) => a.role === role && (me.role === 'Admin' || a.org === me.org))
  if (!list.length) return <p className="dim">No {role.toLowerCase()} applications yet.</p>
  const act = (a: Account, s: Account['status']) => { decide(a.id, s, me.org || me.name); redraw((n) => n + 1) }
  return <>{list.map((a) => (
    <div className="box" key={a.id}>
      <div className="row"><h3>{role === 'Organization' ? a.org : a.name}</h3><span className="tag">{a.status === 'Pending' ? 'Under review' : a.status}</span></div>
      <p className="dim">{a.name} · CNIC {a.cnic.slice(0, 5)}-•••••••-{a.cnic.slice(-1)} · {a.phone} · {a.email}</p>
      {a.docs.map((d) => <button key={d.key} onClick={() => openFile(a.id + '|' + d.key)}>View {d.label}</button>)}
      <div className="row">
        <button className="go" disabled={a.status === 'Approved'} onClick={() => act(a, 'Approved')}>Approve</button>
        <button disabled={a.status === 'Rejected'} onClick={() => act(a, 'Rejected')}>Reject</button>
        <button onClick={() => downloadRecord(a)}>Download record</button>
      </div>
    </div>
  ))}</>
}
