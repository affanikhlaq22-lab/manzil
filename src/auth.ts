// Demo accounts. Everything stays in this browser until a real database is connected.
export type Role = 'Passenger' | 'Driver' | 'Organization' | 'Admin'
export type Doc = { key: string; label: string; file: string; at: number; hash: string }
export type Account = { id: string; role: Role; name: string; email: string; phone: string; cnic: string; org?: string; status: 'Pending' | 'Approved' | 'Rejected'; at: number; pass: string; docs: Doc[]; log: { at: number; by: string; action: string }[] }

export const needed: Record<string, [string, string, boolean][]> = {
  Organization: [
    ['cnicFront', 'Owner CNIC, front', true], ['cnicBack', 'Owner CNIC, back', true],
    ['business', 'Business registration (SECP, partnership deed or sole owner proof)', true],
    ['ntn', 'NTN certificate', true], ['permit', 'Route permit', true],
    ['registration', 'Vehicle registration book', true], ['fitness', 'Vehicle fitness certificate', true],
    ['insurance', 'Insurance', false],
  ],
  Driver: [
    ['cnicFront', 'CNIC, front', true], ['cnicBack', 'CNIC, back', true],
    ['licence', 'Driving licence valid for public transport', true], ['photo', 'Your photo', true],
    ['character', 'Police character certificate', false],
  ],
}
const ADMIN: Account = { id: 'admin', role: 'Admin', name: 'Manzil team', email: 'team@manzil.demo', phone: '', cnic: '', status: 'Approved', at: 0, pass: '', docs: [], log: [] }
export const accounts = (): Account[] => {
  try { return JSON.parse(localStorage.getItem('manzil-accounts') || '[]') } catch { return [] }
}
const write = (list: Account[]) => localStorage.setItem('manzil-accounts', JSON.stringify(list))
export const account = (): Account | null => {
  try {
    const id = localStorage.getItem('manzil-session')
    return id === 'admin' ? ADMIN : accounts().find((a) => a.id === id) || null
  } catch { return null }
}
export const signOut = () => localStorage.removeItem('manzil-session')

async function digest(bytes: ArrayBuffer) {
  if (crypto.subtle) return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
  let h = 2166136261
  for (const b of new Uint8Array(bytes)) h = Math.imul(h ^ b, 16777619)
  return 'basic-' + (h >>> 0).toString(16)
}
const hashText = (t: string) => digest(new TextEncoder().encode(t).buffer as ArrayBuffer)

const store = () => new Promise<IDBDatabase>((ok, no) => {
  const q = indexedDB.open('manzil-docs', 1)
  q.onupgradeneeded = () => q.result.createObjectStore('files')
  q.onsuccess = () => ok(q.result)
  q.onerror = () => no(q.error)
})
async function saveFile(key: string, file: File) {
  const db = await store()
  await new Promise((ok, no) => {
    const t = db.transaction('files', 'readwrite')
    t.objectStore('files').put(file, key)
    t.oncomplete = ok
    t.onerror = () => no(t.error)
  })
}
export async function openFile(key: string) {
  const db = await store()
  const q = db.transaction('files').objectStore('files').get(key)
  q.onsuccess = () => q.result && window.open(URL.createObjectURL(q.result), '_blank')
}

export async function signUp(data: Pick<Account, 'role' | 'name' | 'email' | 'phone' | 'cnic' | 'org'>, password: string, files: Record<string, File>) {
  const list = accounts(), email = data.email.trim().toLowerCase()
  if (list.some((a) => a.email === email)) throw Error('This email already has an account. Sign in instead.')
  if (list.some((a) => a.role === data.role && a.cnic === data.cnic)) throw Error('This CNIC already has a ' + data.role.toLowerCase() + ' account.')
  if (data.role === 'Organization' && list.some((a) => a.role === 'Organization' && a.status !== 'Rejected' && a.org?.toLowerCase() === data.org?.toLowerCase())) throw Error('That organization name is already registered.')
  const id = 'u' + Date.now(), at = Date.now(), docs: Doc[] = []
  for (const [key, label] of needed[data.role] || []) {
    const f = files[key]
    if (!f) continue
    await saveFile(id + '|' + key, f)
    docs.push({ key, label, file: f.name, at, hash: await digest(await f.arrayBuffer()) })
  }
  const status = data.role === 'Passenger' ? 'Approved' : 'Pending'
  write([...list, { ...data, email, id, at, status, docs, pass: await hashText(email + password), log: [{ at, by: data.name, action: 'Signed up and confirmed the documents are genuine' }] }])
  localStorage.setItem('manzil-session', id)
}
export async function signIn(email: string, password: string) {
  const e = email.trim().toLowerCase()
  const found = accounts().find((a) => a.email === e)
  if (!found || found.pass !== (await hashText(e + password))) throw Error('Wrong email or password.')
  localStorage.setItem('manzil-session', found.id)
}
export const signInTeam = () => localStorage.setItem('manzil-session', 'admin')
export const decide = (id: string, status: Account['status'], by: string) =>
  write(accounts().map((a) => (a.id === id ? { ...a, status, log: [...a.log, { at: Date.now(), by, action: status }] } : a)))
export const orgOptions = (demo: string[]) =>
  [...new Set([...demo, ...accounts().filter((a) => a.role === 'Organization' && a.status === 'Approved').map((a) => a.org!)])]
export function downloadRecord(a: Account) {
  const when = (t: number) => new Date(t).toISOString()
  const text = ['MANZIL ACCOUNT RECORD (demo)', 'Role: ' + a.role, 'Name: ' + a.name, 'CNIC: ' + a.cnic, 'Phone: ' + a.phone, 'Email: ' + a.email, 'Organization: ' + (a.org || ''), 'Status: ' + a.status, '', 'DOCUMENTS', ...a.docs.map((d) => d.label + ' | ' + d.file + ' | uploaded ' + when(d.at) + ' | fingerprint ' + d.hash), '', 'HISTORY', ...a.log.map((l) => when(l.at) + ' | ' + l.by + ' | ' + l.action)].join('\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  link.download = 'manzil record ' + a.name + '.txt'
  link.click()
}
