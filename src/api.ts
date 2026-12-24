// Single data layer. Replace these functions with Supabase calls when connecting the backend.
import { useState } from 'react'
export type Row = { id: string; title: string; note?: string; status?: string }
const r = (title: string, note = '', status = ''): Row => ({ id: title, title, note, status })
const seed: Record<string, Row[]> = {
  orgs: [r('W-11 Coach Union (demo)', 'Ajrak minibus · route W-11', 'Approved'), r('Green Line Electric (demo)', 'Electric · route G-7', 'Approved'), r('Campus Shuttle Co. (demo)', 'University / Company · route D-11', 'Pending')],
  vehicles: [r('JE-4707', 'Ajrak minibus · W-11', 'Active'), r('JE-4847', 'Electric · G-7', 'Active')],
  staff: [r('Farooq Shah', 'Driver · JE-4707', 'Approved'), r('Bilal Ahmed', 'Conductor · JE-4707', 'Pending')],
  news: [r('G-7 delay', 'About 10 minutes near Korangi Road', 'Unread')],
  offers: [r('Student fare', '20% off on D-11, sponsor funded demo', 'Available')],
  help: [r('Passenger needs help boarding', 'W-11 · Civic Centre', 'New')],
  reports: [], contacts: [], trips: [], campaigns: [], audit: [],
}
export function useList(name: string) {
  const key = 'manzil-' + name
  const read = (): Row[] => {
    try { return JSON.parse(localStorage.getItem(key)!) || seed[name] || [] } catch { return seed[name] || [] }
  }
  const [rows, set] = useState(read)
  const put = (next: Row[]) => {
    set(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch {}
  }
  return {
    rows,
    add: (title: string, note = '', status = '') => put([{ id: crypto.randomUUID?.() || String(Date.now()), title, note, status }, ...read()]),
    set: (id: string, status: string) => put(read().map((x) => (x.id === id ? { ...x, status } : x))),
    remove: (id: string) => put(read().filter((x) => x.id !== id)),
  }
}
