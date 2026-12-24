export type Van = { id: string; seats: number; approved: boolean }
export const vans: Van[] = [
  { id: 'Van 3', seats: 8, approved: true },
  { id: 'Van 9', seats: 14, approved: false },
  { id: 'Van 12', seats: 15, approved: true },
]
export type Report = { van?: string; count?: number; problem?: string; place?: string }
// On-device rules extractor. Swap for a model call once there is a secure backend.
export function extract(text: string): Report {
  const van = text.match(/van\s*#?\s*(\d+)/i)?.[1]
  const count = text.match(/(\d+)\s*(log|people|passengers?|sawari|students|riders|لوگ)/i)?.[1]
  return {
    van: van && 'Van ' + van,
    count: count ? Number(count) : undefined,
    problem: /kharab|broke|breakdown|puncture|band ho|خراب/i.test(text) ? 'Breakdown' : undefined,
    place: (text.match(/\b(?:at|near)\s+([^,.]+)/i)?.[1] || text.match(/([\p{L}\d -]+?)\s+(?:par|pe|ke paas)\b/iu)?.[1])?.trim(),
  }
}
export const missing = (r: Report) =>
  (['van', 'count', 'problem', 'place'] as const).filter((k) => !r[k])
export function check(v: Van, r: Report): string[] {
  const why: string[] = []
  if (v.id === r.van) why.push('This is the broken van')
  if (v.seats < (r.count || 0)) why.push(v.seats + ' seats, ' + r.count + ' needed')
  if (!v.approved) why.push('Driver is not approved')
  return why
}
export type State = {
  text: string
  report: Report
  status: 'idle' | 'details' | 'review' | 'assigned' | 'arrived' | 'unresolved'
  van?: string
  started?: number
  expires?: number
  stopped?: number
  reason?: string
}
export const empty: State = { text: '', report: {}, status: 'idle' }
export function submit(text: string, now: number, old = empty, ai: Report = {}): State {
  const report: Report = { ...old.report }
  const found: Report = extract(text)
  for (const [k, v] of Object.entries(ai)) if (v) Object.assign(found, { [k]: v })
  const asked = old.status === 'details' ? missing(old.report)[0] : undefined
  const bare = text.trim().replace(/[.!]+$/, '')
  if (asked === 'place' && !found.place) found.place = bare
  if (asked === 'count' && !found.count && /^\d+$/.test(bare)) found.count = Number(bare)
  if (asked === 'van' && !found.van && /^\d+$/.test(bare)) found.van = 'Van ' + bare
  if (asked === 'problem' && !found.problem) found.problem = bare
  for (const [k, v] of Object.entries(found)) if (v) Object.assign(report, { [k]: v })
  const next = { ...old, text: old.text || text, report, started: old.started || now }
  if (missing(report).length) return { ...next, status: 'details' }
  if (!vans.some((v) => !check(v, report).length))
    return { ...next, status: 'unresolved', reason: 'No van passes the rules' }
  return { ...next, status: 'review', expires: now + 180000 }
}
export const expire = (s: State, now: number): State =>
  s.status === 'review' && now >= s.expires!
    ? { ...s, status: 'unresolved', reason: 'Availability expired before approval' }
    : s
export const escalation = (s: State) =>
  `ESCALATION (fictional demo)\n${s.report.van} broke down at ${s.report.place}. ${s.report.count} people are waiting.\nReason unresolved: ${s.reason}.\nPlease arrange an approved replacement and confirm.`
