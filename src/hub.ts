// Shared demo data: buses, reports, reviews, stop alerts. Synced through server.cjs.
import { useSyncExternalStore } from 'react'
import { busType } from './busTypes'
import { feed, type Vehicle } from './transit'

export type Row = { id: string; bus: string; org: string; at: number; plate?: string; driver?: string; kind?: string; details?: string; status?: string; stars?: number; reason?: string }
type Kind = 'buses' | 'reports' | 'reviews' | 'stops'
type Data = Record<Kind, Row[]>
const KEY = 'manzil-hub'
const empty = (): Data => ({ buses: [], reports: [], reviews: [], stops: [] })
let data: Data = empty()
try { data = { ...data, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch {}
const subs = new Set<() => void>()
const keep = (next: Data) => {
  data = next
  try { localStorage.setItem(KEY, JSON.stringify(data)) } catch {}
  subs.forEach((f) => f())
}
const send = (k: Kind, row: Row) =>
  fetch('/api/hub', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k, row }) }).catch(() => {})
export function put(k: Kind, row: Row) {
  keep({ ...data, [k]: [row, ...data[k].filter((x) => x.id !== row.id)] })
  send(k, row)
}
async function poll() {
  try {
    const res = await fetch('/api/hub')
    if (!res.headers.get('content-type')?.includes('json')) return
    const remote: Partial<Data> = await res.json()
    const next = empty()
    for (const k of Object.keys(next) as Kind[]) {
      const theirs = remote[k] || []
      const mine = data[k].filter((x) => !theirs.some((y) => y.id === x.id))
      mine.forEach((x) => send(k, x))
      next[k] = [...theirs, ...mine].sort((a, b) => b.at - a.at)
    }
    if (JSON.stringify(next) !== JSON.stringify(data)) keep(next)
  } catch {}
}
poll()
setInterval(poll, 2000)
export const useHub = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => data)

export const orgNames = ['W-11 Coach Union (demo)', 'Green Line Electric (demo)', 'Campus Shuttle Co. (demo)']
const drivers = ['Aslam Khan', 'Rashid Ali', 'Imran Baloch', 'Naveed Ahmed', 'Sajid Hussain', 'Farooq Shah']
export const busIds = () => feed.snapshot(0).map((v: Vehicle) => v.id)
// A registered bus wins over the demo placeholder.
export function busInfo(id: string, hub: Data) {
  const reg = hub.buses.find((b) => b.id === id && b.status !== 'Removed')
  const n = Number(id.split('· ')[1]) || 101
  const route = id.split(' ')[0]
  return {
    plate: reg?.plate || 'JE-' + (4000 + n * 7),
    driver: reg?.driver || drivers[n % drivers.length],
    org: reg?.org || busType(route).owner,
    registered: !!reg,
  }
}
// Weighted score, so one 5 star review cannot outrank many strong ones.
export function ranking(hub: Data) {
  const names = [...new Set([...orgNames, ...hub.buses.map((b) => b.org), ...hub.reviews.map((x) => x.org)])]
  return names
    .map((org) => {
      const list = hub.reviews.filter((x) => x.org === org)
      const sum = list.reduce((t, x) => t + (x.stars || 0), 0)
      return { org, count: list.length, average: list.length ? sum / list.length : 0, score: list.length ? (sum + 3 * 5) / (list.length + 5) : 0 }
    })
    .sort((a, b) => b.score - a.score || b.count - a.count || a.org.localeCompare(b.org))
}
