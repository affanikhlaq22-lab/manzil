import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { createRoot } from 'react-dom/client'
import {
  Search,
  Map as MapIcon,
  Route as RouteIcon,
  Bookmark,
  UserRound,
  MapPin,
  Layers,
  LocateFixed,
  Minus,
  Plus,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  ArrowRight,
  UsersRound,
  X,
  Navigation,
  BusFront,
  Check,
  Sun,
  Moon,
  Scan,
  Clock3,
  Radio,
} from 'lucide-react'
import { TransitMap, type MapApi } from './TransitMap'
import {
  feed,
  routes,
  distance,
  etaText,
  estimatedMinutes,
  type Vehicle,
  type Route,
  type Stop,
  type Point,
} from './transit'
import './ui.css'

const tabs = [
  ['Map', MapIcon],
  ['Routes', RouteIcon],
  ['Saved', Bookmark],
] as const
const norm = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, '')
const aliases: Record<string, string> = {
  Numaish:
    'numaesh numaish chowrangi مزار قائد نمائش Mazar e Quaid MA Jinnah Road',
  Saddar: 'sadar صدر',
  Clifton: 'کلفٹن',
  'Gulshan-e-Iqbal': 'gulshan iqbal گلشن اقبال',
  NIPA: 'نیپا',
  'Sea View': 'seaview beach',
  Karsaz: 'shahrah e faisal',
}
const marker = (r: Route) => ({ '--route': r.color }) as CSSProperties
const chip = (r: Route) => (
  <span className="chip" style={marker(r)}>
    {r.id}
  </span>
)
const initialSaved = () => {
  try {
    return JSON.parse(localStorage.getItem('manzil-routes') || '[]') as string[]
  } catch {
    return []
  }
}
function App() {
  const map = useRef<MapApi>(null),
    input = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState('Map'),
    [route, setRoute] = useState<Route>(),
    [stop, setStop] = useState<Stop>()
  const [bus, setBus] = useState<string>(),
    [follow, setFollow] = useState(false),
    [fold, setFold] = useState(false)
  const [query, setQuery] = useState(''),
    [popup, pop] = useState(''),
    [notice, say] = useState('')
  const [light, setLight] = useState(false),
    [labels, setLabels] = useState(true),
    [stops, setStops] = useState(true)
  const [saved, setSaved] = useState(initialSaved),
    [status, setStatus] = useState('Loading Karachi map…')
  const [pos, setPos] = useState<Point>(),
    [view, setView] = useState<{ center: Point; ids: string[] }>({
      center: [67.04, 24.86],
      ids: [],
    })
  const [vehicles, setVehicles] = useState(() =>
    feed.snapshot(performance.now() / 1000),
  )
  const v = vehicles.find((t) => t.id === bus)
  const touch = useRef(0)
  const panel = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = panel.current
    if (!el) return
    const sync = () =>
      el.parentElement?.style.setProperty('--sheet', el.offsetHeight + 'px')
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [mode, route, stop, bus, fold])
  useEffect(() => {
    const t = setInterval(
      () => setVehicles(feed.snapshot(performance.now() / 1000)),
      1000,
    )
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.menu,.search,.trigger')) pop('')
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        pop('')
        input.current?.blur()
      }
      if (e.key === '/' && document.activeElement !== input.current) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', key)
    return () => {
      clearInterval(t)
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => say(''), 4200)
      return () => clearTimeout(timer)
    }
  }, [notice])
  const reset = () => {
    pop('')
    setQuery('')
    input.current?.blur()
    setFollow(false)
    setFold(false)
    setBus(undefined)
    setStop(undefined)
  }
  function home(tab = 'Map') {
    reset()
    setRoute(undefined)
    setMode(tab)
    map.current?.fit()
  }
  function selectRoute(r: Route, s?: Stop) {
    reset()
    setRoute(r)
    setMode('Routes')
    setStop(s)
    if (s) map.current?.focus(s.coord, 14)
    else map.current?.fit(r)
  }
  function selectBus(id: string) {
    const t = feed.snapshot(performance.now() / 1000).find((b) => b.id === id)
    if (!t) return
    reset()
    setMode('Map')
    setRoute(t.route)
    setBus(id)
    map.current?.focus(t.coord, 13.3)
  }
  function save(r: Route) {
    const exists = saved.includes(r.id),
      next = exists ? saved.filter((k) => k !== r.id) : [...saved, r.id]
    setSaved(next)
    try {
      localStorage.setItem('manzil-routes', JSON.stringify(next))
    } catch {
      say('Saved for this session only')
      return
    }
    say(r.id + (exists ? ' removed from Saved' : ' saved on this device'))
  }
  function locate() {
    if (!navigator.geolocation) {
      say('Location unavailable. Search for a stop.')
      return
    }
    say('Finding your location…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const p: Point = [coords.longitude, coords.latitude]
        if (p[0] < 66.89 || p[0] > 67.22 || p[1] < 24.75 || p[1] > 25.04) {
          say('Outside the Karachi demo area. Search for a stop.')
          return
        }
        setPos(p)
        setFollow(false)
        map.current?.locate(p)
        say('Showing your location')
      },
      () => say('Location unavailable. Search by stop or route.'),
      { timeout: 8000 },
    )
  }
  const menus = (id: string) => pop(popup === id ? '' : id)
  const matching = routes.filter((r) =>
    norm(r.id + ' ' + r.from + ' ' + r.to).includes(norm(query)),
  )
  const results = routes.flatMap((r) =>
    r.stops
      .filter(
        (s) =>
          query.trim() &&
          norm(s.name + ' ' + (aliases[s.name] || '')).includes(norm(query)),
      )
      .map((s) => ({ r, s })),
  )
  const visible = vehicles.filter((t) => view.ids.includes(t.id))
  const near = [...visible].sort(
    (a, b) =>
      distance(a.coord, pos || view.center) -
      distance(b.coord, pos || view.center),
  )
  const list = routes.flatMap((r) =>
    near.filter((t) => t.route === r).slice(0, 1),
  )
  const assigned = vehicles.filter((b) => b.route === route)
  const active =
    mode === 'Saved' ? routes.filter((r) => saved.includes(r.id)) : routes
  const title = v
    ? 'Bus details'
    : stop
      ? 'Stop details'
      : route
        ? 'Route details'
        : mode === 'Map'
          ? 'Nearby buses'
          : mode === 'Saved'
            ? 'Saved routes'
            : 'All routes'
  const busRow = (t: Vehicle) => (
    <button key={t.id} className="row" onClick={() => selectBus(t.id)}>
      {route ? <BusFront size={22} color={t.route.color} /> : chip(t.route)}
      <span className="copy">
        <b>{route ? t.id : 'To ' + t.destination}</b>
        <small>Next · {t.next.name}</small>
      </span>
      <strong>{etaText(t)}</strong>
      <ChevronRight size={16} />
    </button>
  )
  const routeRow = (r: Route) => (
    <button key={r.id} className="row" onClick={() => selectRoute(r)}>
      {chip(r)}
      <span className="copy">
        <b>
          {r.from} → {r.to}
        </b>
        <small>
          {r.stops.length} stops · ~{estimatedMinutes(r)} min
        </small>
      </span>
      <ChevronRight size={17} />
    </button>
  )
  const nav = (
    <nav>
      {tabs.map(([tab, Icon]) => (
        <button key={tab} aria-pressed={mode === tab} onClick={() => home(tab)}>
          <Icon size={18} />
          {tab}
        </button>
      ))}
    </nav>
  )
  const logo = '/brand/Karachi-Bus-Ajrak-' + (light ? 'Light' : 'Dark') + '.svg'
  return (
    <main
      className={
        (light ? 'light ' : '') +
        (fold ? 'fold ' : '') +
        (route || mode !== 'Map' ? 'detail' : '')
      }
    >
      <TransitMap
        ref={map}
        light={light}
        selected={route}
        bus={bus}
        tracking={follow}
        showStops={stops}
        labels={labels}
        onMove={(center, ids) => setView({ center, ids })}
        onPan={() => setFollow(false)}
        onRoute={selectRoute}
        onBus={selectBus}
        onStatus={setStatus}
      />
      <header className="surface">
        <button className="brand" onClick={() => home()}>
          <img src={logo} alt="" />
          Manzil{' '}
          <span lang="ur" dir="rtl">
            منزل
          </span>
        </button>
        <div className="search">
          <Search size={20} />
          <input
            aria-label="Search Karachi"
            ref={input}
            value={query}
            placeholder="Where do you want to go?"
            onFocus={() => pop('search')}
            onChange={(e) => {
              setQuery(e.target.value)
              pop('search')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (
                  matching[0] &&
                  (!results.length || norm(matching[0].id) === norm(query))
                )
                  selectRoute(matching[0])
                else if (results[0]) selectRoute(results[0].r, results[0].s)
              }
            }}
          />
          {popup === 'search' || query ? (
            <button
              className="icon"
              aria-label="Close search"
              onClick={() => {
                setQuery('')
                pop('')
              }}
            >
              <X size={18} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
          {popup === 'search' && (
            <div className="surface menu results">
              <small>{query ? 'Search results' : 'Explore demo routes'}</small>
              {results.map(({ r, s }) => (
                <button
                  className="row"
                  key={s.name}
                  onClick={() => selectRoute(r, s)}
                >
                  <MapPin size={17} />
                  <span className="copy">{s.name}</span>
                  {chip(r)}
                </button>
              ))}
              {matching.map(routeRow)}
              {!results.length && !matching.length && (
                <p>No matches. Try W-11, Saddar or Clifton.</p>
              )}
            </div>
          )}
        </div>
        {nav}
        <button className="trigger demo" onClick={() => menus('demo')}>
          <i />
          Demo mode
        </button>
        <button
          className="trigger profile"
          aria-label="Passenger account"
          onClick={() => menus('account')}
        >
          <UserRound size={20} />
        </button>
        {popup === 'account' && (
          <div className="surface menu account">
            <h3>Guest passenger</h3>
            <p>Karachi · Local demo</p>
            <button onClick={() => home('Saved')}>
              <Bookmark />
              Saved routes ({saved.length})
            </button>
            <button onClick={() => setLight(!light)}>
              {light ? <Moon /> : <Sun />}
              {light ? 'Night' : 'Day'} map
            </button>
            <small>Staff access</small>
            {['Crew', 'Organization', 'Admin'].map((x) => (
              <a key={x} href={'/' + x.toLowerCase()}>
                {x}
                <ChevronRight />
              </a>
            ))}
          </div>
        )}
        {popup === 'demo' && (
          <div className="surface menu account">
            <h3>Karachi demo</h3>
            <p>
              These buses are simulated. Routes, stops, occupancy and times are
              illustrative. No live GPS feed is connected.
            </p>
            <button onClick={() => pop('')}>
              <Check />
              Got it
            </button>
          </div>
        )}
      </header>
      {(notice || status) && (
        <div className="surface toast" role="status">
          {notice || status}
          {!notice && status && !status.startsWith('Loading') && (
            <button onClick={() => location.reload()}>Retry</button>
          )}
        </div>
      )}
      <div className="tools">
        {popup === 'layers' && (
          <div className="surface menu layers">
            <h3>Map display</h3>
            {(
              [
                [
                  light ? 'Night map' : 'Day map',
                  light ? Moon : Sun,
                  () => setLight(!light),
                  false,
                ],
                ['Stop markers', MapPin, () => setStops(!stops), stops],
                ['Place names', MapIcon, () => setLabels(!labels), labels],
              ] as const
            ).map(([name, Icon, action, enabled]) => (
              <button key={name} onClick={action}>
                <Icon />
                {name}
                {enabled && <Check className="ml-auto" />}
              </button>
            ))}
          </div>
        )}
        <button
          className="surface trigger"
          aria-label="Map display"
          title="Map display"
          onClick={() => menus('layers')}
        >
          <Layers />
        </button>
        <div className="surface zoom">
          <button aria-label="Zoom in" onClick={() => map.current?.zoom(1)}>
            <Plus />
          </button>
          <button aria-label="Zoom out" onClick={() => map.current?.zoom(-1)}>
            <Minus />
          </button>
        </div>
        <button
          className="surface"
          aria-label="Fit routes"
          title="Fit routes"
          onClick={() => {
            setFollow(false)
            map.current?.fit(route)
          }}
        >
          <Scan />
        </button>
        <button
          className="surface"
          aria-label="My location"
          title="My location"
          onClick={locate}
        >
          <LocateFixed />
        </button>
      </div>
      <section
        ref={panel}
        className="surface panel"
        key={title + (route?.id || '') + (stop?.name || '')}
        aria-label={title}
      >
        <div
          className="panelTop"
          onTouchStart={(e) => (touch.current = e.touches[0].clientY)}
          onTouchEnd={(e) => {
            const dif = e.changedTouches[0].clientY - touch.current
            if (Math.abs(dif) > 25) setFold(dif > 0)
          }}
        >
          {route && (
            <button
              className="icon"
              aria-label="Back"
              onClick={() => (stop ? selectRoute(route) : home(mode))}
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <button
            className="heading"
            onClick={() => setFold(!fold)}
            aria-expanded={!fold}
          >
            {!route && (
              <small className="city">
                <MapPin size={14} />
                Karachi<span>·</span>
                {visible.length} {visible.length === 1 ? 'bus' : 'buses'} in
                view
              </small>
            )}
            <h2>
              {fold && v
                ? v.id + ' · ' + etaText(v)
                : fold && route
                  ? route.id + ' to ' + route.to
                  : title}
            </h2>
          </button>
          {route && (
            <button
              className="icon"
              aria-label="Save route"
              aria-pressed={saved.includes(route.id)}
              onClick={() => save(route)}
            >
              <Bookmark
                size={19}
                fill={saved.includes(route.id) ? 'currentColor' : 'none'}
              />
            </button>
          )}
          <button
            className="icon foldButton"
            aria-label="Toggle panel"
            onClick={() => setFold(!fold)}
          >
            {fold ? <ChevronUp /> : <ChevronDown />}
          </button>
        </div>
        {!fold && (
          <div className="body">
            {v ? (
              <>
                <div className="trip">
                  {chip(v.route)}
                  <h3>To {v.destination}</h3>
                </div>
                <p>
                  Bus {v.id} · {v.status}
                </p>
                <small>
                  {v.route.from} → {v.route.to}
                </small>
                <div className="arrival">
                  <strong>{etaText(v)}</strong>
                  <div>
                    <b>{v.next.name}</b>
                    <small>Estimated arrival</small>
                  </div>
                </div>
                <p className="flex gap-2">
                  <Navigation size={16} />
                  {v.status === 'At stop'
                    ? 'At ' + v.next.name
                    : 'After ' + v.previous.name}
                </p>
                <p className="flex gap-2">
                  <UsersRound size={16} />
                  {v.occupancy}
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    if (!follow) map.current?.focus(v.coord, 14)
                    setFollow(!follow)
                  }}
                >
                  <Radio size={18} />
                  {follow ? 'Stop tracking' : 'Track bus'}
                </button>
                <button className="link" onClick={() => selectRoute(v.route)}>
                  View {v.route.id} route <ArrowRight />
                </button>
              </>
            ) : route ? (
              <>
                <div className="trip">
                  {chip(route)}
                  <h3>{stop ? stop.name : route.from + ' → ' + route.to}</h3>
                </div>
                {stop ? (
                  <>
                    <p>Demo stop · Toward {route.to}</p>
                    {assigned
                      .filter(
                        (t) => t.destination === route.to && t.next.m <= stop.m,
                      )
                      .map((t) => (
                        <button
                          key={t.id}
                          className="row"
                          onClick={() => selectBus(t.id)}
                        >
                          <BusFront />
                          <span className="copy">
                            {t.id}
                            <small>Estimated arrival</small>
                          </span>
                          ~
                          {Math.max(
                            1,
                            Math.round(t.eta + (stop.m - t.next.m) / 450),
                          )}{' '}
                          min
                        </button>
                      ))}
                    {!assigned.some(
                      (t) => t.destination === route.to && t.next.m <= stop.m,
                    ) && <p>No more buses approaching this stop.</p>}
                    <button className="link" onClick={() => selectRoute(route)}>
                      See all stops <ArrowRight />
                    </button>
                  </>
                ) : (
                  <>
                    <p className="flex items-center gap-2">
                      <Clock3 size={15} />~{estimatedMinutes(route)} min ·{' '}
                      {(route.length / 1000).toFixed(1)} km ·{' '}
                      {route.stops.length} stops
                    </p>
                    <small className="caption">
                      {assigned.length} assigned buses
                    </small>
                    {assigned.map(busRow)}
                    <small className="caption">Route stops</small>
                    <div style={marker(route)}>
                      {route.stops.map((s) => (
                        <button
                          key={s.name}
                          className="stop"
                          onClick={() => selectRoute(route, s)}
                        >
                          {s.name}
                          <ChevronRight size={15} />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : mode === 'Map' ? (
              <>
                {list.map(busRow)}
                {!list.length && (
                  <button className="row" onClick={() => home()}>
                    No buses in view · Show all routes
                  </button>
                )}
                <button className="link" onClick={() => home('Routes')}>
                  View all routes <ArrowRight />
                </button>
              </>
            ) : (
              <>
                {active.map(routeRow)}
                {!active.length && (
                  <>
                    <p>Save a route with the bookmark beside its name.</p>
                    <button className="link" onClick={() => home('Routes')}>
                      Explore routes <ArrowRight />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        )}
        {nav}
      </section>
    </main>
  )
}
if (
  ['/crew', '/organization', '/admin'].includes(
    location.pathname.replace(/\/$/, ''),
  )
) {
  const page = await fetch('/legacy/index.html').then((r) => r.text())
  document.open()
  document.write(page)
  document.close()
} else createRoot(document.getElementById('root')!).render(<App />)
