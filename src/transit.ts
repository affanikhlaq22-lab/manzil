import w from './W-11.json'
import g from './G-7.json'
import d from './D-11.json'
export type Point = [number, number]
export const distance = (a: number[], b: number[]) =>
  Math.hypot((a[0] - b[0]) * 101000, (a[1] - b[1]) * 111200)
export const routes = [w, g, d].map((feature) => {
  const coords = feature.geometry.coordinates as Point[]
  const at = [0]
  for (let i = 1; i < coords.length; i++)
    at.push(at[i - 1] + distance(coords[i - 1], coords[i]))
  let start = 0
  const stops = feature.properties.stops.map(({ name, coord }) => {
    let best = start
    for (let i = start; i < coords.length; i++)
      if (distance(coord, coords[i]) < distance(coord, coords[best])) best = i
    start = best + 1
    return { name, coord: coords[best], m: at[best] }
  })
  const { id, color } = feature.properties
  return {
    id,
    color,
    coords,
    at,
    stops,
    length: at.at(-1)!,
    from: stops[0].name,
    to: stops.at(-1)!.name,
  }
})
export type Route = (typeof routes)[number]
export type Stop = Route['stops'][number]
export type Vehicle = {
  id: string
  route: Route
  coord: Point
  heading: number
  next: Stop
  previous: Stop
  eta: number
  occupancy: string
  destination: string
  status: string
}
export interface VehicleFeed {
  snapshot(seconds: number): Vehicle[]
}
function sample(r: Route, m: number): Point {
  const i = Math.max(
    1,
    r.at.findIndex((t) => t >= Math.min(r.length, m)),
  )
  const a = r.coords[i - 1],
    b = r.coords[i],
    f = (Math.max(m, 0) - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1)
  return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]
}
// Each demo trip follows the road geometry, dwelling for 12 seconds per stop.
const seeds = [
  [0.21, 0.77],
  [0.39, 0.83],
  [0.13, 0.68],
]
const trips = routes.flatMap((route, i) =>
  seeds[i].map((fraction, j) => {
    const speed = 6.8 + i * 0.6 + j * 0.7
    const schedule = route.stops.map((s, k) => s.m / speed + 12 * k)
    return {
      route,
      speed,
      schedule,
      initial: schedule.at(-1)! * fraction,
      id: route.id + ' · ' + (101 + i * 20 + j * 3),
      occupancy: ['Seats available', 'Moderately busy', 'Crowded'][(i + j) % 3],
    }
  }),
)
export const demoFeed: VehicleFeed = {
  snapshot(seconds) {
    return trips.map(
      ({ route: r, speed, schedule, initial, id, occupancy }) => {
        const end = schedule.at(-1)!,
          clock = (initial + seconds) % (end * 2),
          reverse = clock > end
        const t = reverse ? end * 2 - clock : clock
        const k = Math.max(
          1,
          schedule.findIndex((x) => x >= t),
        )
        const a = r.stops[k - 1],
          b = r.stops[k]
        const m = Math.min(b.m, a.m + (t - schedule[k - 1]) * speed)
        const front = sample(r, m + 75),
          back = sample(r, m - 75)
        const heading =
          (Math.atan2((front[0] - back[0]) * 0.91, front[1] - back[1]) * 180) /
            Math.PI +
          (reverse ? 180 : 0)
        const next = reverse ? a : b
        return {
          id,
          route: r,
          coord: sample(r, m),
          heading,
          next,
          previous: reverse ? b : a,
          eta: Math.ceil(Math.abs(next.m - m) / speed / 60),
          occupancy,
          destination: reverse ? r.from : r.to,
          status: m === b.m ? 'At stop' : 'In service',
        }
      },
    )
  },
}
export const feed: VehicleFeed = demoFeed
export const estimatedMinutes = (r: Route) =>
  Math.round((r.length / 7.5 + 12 * (r.stops.length - 2)) / 60)
export const etaText = (v: Vehicle) =>
  v.eta ? '~' + v.eta + ' min' : 'Arriving'
