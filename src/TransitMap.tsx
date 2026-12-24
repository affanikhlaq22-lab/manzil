import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react'
import ml, { LngLatBounds } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { routes, feed, type Point, type Route, type Stop } from './transit'
import busSvg from './bus.svg?raw'
import { style, emphasis } from './style'

export type MapApi = {
  fit: (route?: Route) => void
  focus: (point: Point, zoom?: number) => void
  zoom: (n: number) => void
  locate: (point: Point) => void
}
type Props = {
  selected?: Route
  bus?: string
  tracking: boolean
  light: boolean
  showStops: boolean
  labels: boolean
  onMove: (center: Point, visible: string[]) => void
  onPan: () => void
  onRoute: (route: Route, stop?: Stop) => void
  onBus: (id: string) => void
  onStatus: (msg: string) => void
}
const narrow = () => innerWidth < 760
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const offset = (): Point => (narrow() ? [0, 0] : [142, 15])
function fit(map: ml.Map, route?: Route, initial = false) {
  const b = new LngLatBounds()
  for (const r of route ? [route] : routes)
    for (const c of r.coords) b.extend(c)
  const small = narrow()
  const padding = small
    ? { top: 32, left: 26, right: 56, bottom: 22 }
    : {
        top: Math.min(146, innerHeight * 0.2),
        left: Math.min(innerWidth * 0.35, 382),
        right: 94,
        bottom: Math.min(82, innerHeight * 0.15),
      }
  map.fitBounds(b, { padding, duration: initial ? 0 : 640, maxZoom: 14 })
}

export const TransitMap = forwardRef<MapApi, Props>(
  function TransitMap(props, ref) {
    const host = useRef<HTMLDivElement>(null),
      map = useRef<ml.Map | null>(null)
    const current = useRef(props),
      user = useRef<ml.Marker | null>(null)
    current.current = props
    const renderStyle = () => {
      const m = map.current
      if (!m?.getLayer('line')) return
      const p = current.current,
        id = p.selected?.id || ''
      m.setPaintProperty('line', 'line-opacity', emphasis(id, 1))
      m.setPaintProperty('glow', 'line-opacity', emphasis(id, 0.48))
      m.setPaintProperty('stops', 'circle-opacity', emphasis(id, 1))
      m.setPaintProperty('stops', 'circle-stroke-opacity', emphasis(id, 1))
      m.setFilter('stopNames', ['==', 'id', id])
      for (const name of ['stops', 'stopNames'])
        m.setLayoutProperty(
          name,
          'visibility',
          p.showStops ? 'visible' : 'none',
        )
      for (const name of ['labels1', 'labels2', 'labels3', 'roads'])
        m.setLayoutProperty(name, 'visibility', p.labels ? 'visible' : 'none')
    }
    useImperativeHandle(ref, () => ({
      fit: (r) =>
        requestAnimationFrame(() => {
          if (map.current) fit(map.current.resize(), r)
        }),
      focus: (point, zoom = 13.4) =>
        requestAnimationFrame(() =>
          map.current
            ?.resize()
            .easeTo({ center: point, zoom, offset: offset(), duration: 650 }),
        ),
      zoom: (n) => {
        const m = map.current
        if (m) m.zoomTo(m.getZoom() + n, { duration: 300 })
      },
      locate: (point) => {
        const m = map.current
        if (!m) return
        if (!user.current) {
          const el = document.createElement('div')
          el.className = 'you'
          user.current = new ml.Marker({ element: el })
            .setLngLat(point)
            .addTo(m)
        }
        user.current.setLngLat(point)
        m.easeTo({ center: point, zoom: 13, offset: offset() })
      },
    }))
    useEffect(() => {
      let m: ml.Map
      try {
        m = new ml.Map({
          container: host.current!,
          style: style(props.light),
          center: [67.045, 24.86],
          zoom: 11.6,
          minZoom: 9,
          maxZoom: 16,
          maxBounds: [
            [66.89, 24.75],
            [67.22, 25.04],
          ],
          attributionControl: false,
          renderWorldCopies: false,
          dragRotate: false,
          touchPitch: false,
          pitchWithRotate: false,
          fadeDuration: 150,
        })
      } catch {
        props.onStatus(
          'WebGL unavailable. Enable graphics acceleration to load the map.',
        )
        return
      }
      map.current = m
      m.touchZoomRotate.disableRotation()
      m.addControl(new ml.AttributionControl({ compact: true }), 'bottom-right')
      fit(m, undefined, true)
      m.on('style.load', renderStyle)
      m.on('sourcedata', (e) => {
        if (e.sourceId === 'city' && e.isSourceLoaded && current.current)
          current.current.onStatus('')
      })
      m.on('load', () => {
        renderStyle()
        current.current.onStatus('')
      })
      m.on('error', (e) => {
        console.warn(e.error)
        current.current.onStatus('Some map details could not load.')
      })
      const pan = () => current.current.onPan()
      m.on('dragstart', pan)
      m.on('click', (e) => {
        if (!m.getLayer('hit')) return
        const { x, y } = e.point
        const features = m.queryRenderedFeatures(
          [
            [x - 7, y - 7],
            [x + 7, y + 7],
          ],
          { layers: ['stops', 'stopNames', 'hit'] },
        )
        const selected =
          features.find((f) => f.source === 'stops') || features[0]
        const r = routes.find((t) => t.id === selected?.properties.id)
        if (r)
          current.current.onRoute(
            r,
            r.stops.find((s) => s.name === selected.properties.name),
          )
      })
      m.on('mousemove', (e) => {
        if (m.getLayer('hit'))
          m.getCanvas().style.cursor = m.queryRenderedFeatures(e.point, {
            layers: ['hit', 'stops', 'stopNames'],
          }).length
            ? 'pointer'
            : ''
      })
      const markers = feed.snapshot(0).map((v) => {
        const el = document.createElement('button')
        el.className = 'vehicle'
        el.setAttribute('aria-label', 'View bus ' + v.id)
        el.style.setProperty('--route', v.route.color)
        const tag = document.createElement('span')
        tag.textContent = v.route.id
        const art = new Image()
        art.alt = ''
        art.draggable = false
        const sprite = busSvg.replace('W-11', v.route.id)
        const images = [
          sprite,
          sprite.replace(
            '<text ',
            '<text transform="translate(52 0) scale(-1 1)" ',
          ),
        ].map(
          (svg) =>
            'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
        )
        art.src = images[0]
        el.append(tag, art)
        el.onclick = (e) => {
          e.stopPropagation()
          current.current.onBus(v.id)
        }
        return {
          el,
          art,
          images,
          flipped: false,
          marker: new ml.Marker({ element: el, subpixelPositioning: true })
            .setLngLat(v.coord)
            .addTo(m),
        }
      })
      let last = -1000,
        checked = -1000,
        frame = 0,
        old = ''
      const animate = (now: number) => {
        frame = requestAnimationFrame(animate)
        const p = current.current
        if (now - last < (reduced.matches ? 1000 : 50)) return
        last = now
        const visible: string[] = []
        const vehicles = feed.snapshot(now / 1000)
        vehicles.forEach((v, i) => {
          const { el, marker, art } = markers[i]
          const selected = p.bus === v.id
          el.classList.toggle('muted', !!p.selected && p.selected !== v.route)
          el.classList.toggle('selected', selected)
          const angle = ((v.heading % 360) + 360) % 360
          const tilt = Math.min(
            32,
            Math.max(-32, angle < 180 ? angle - 113 : angle - 247),
          )
          const flipped = angle < 180
          if (flipped !== markers[i].flipped) {
            markers[i].flipped = flipped
            art.src = markers[i].images[Number(flipped)]
            art.style.transform = flipped ? 'scaleX(-1)' : ''
          }
          art.style.rotate = tilt + 'deg'
          marker.setLngLat(v.coord)
          if (m.getBounds().contains(v.coord)) visible.push(v.id)
          if (selected && p.tracking && !m.isMoving() && now - checked > 1000)
            m.easeTo({
              center: v.coord,
              offset: offset(),
              duration: reduced.matches ? 0 : 920,
              easing: (t) => t,
            })
        })
        if (now - checked > 1000 || old !== visible.join()) {
          checked = now
          old = visible.join()
          current.current.onMove(m.getCenter().toArray() as Point, visible)
        }
      }
      frame = requestAnimationFrame(animate)
      const resize = () => {
        m.resize()
        if (!current.current.bus && !document.activeElement?.matches('input'))
          fit(m, current.current.selected, true)
      }
      window.addEventListener('resize', resize)
      return () => {
        cancelAnimationFrame(frame)
        window.removeEventListener('resize', resize)
        markers.forEach((t) => t.marker.remove())
        m.remove()
        map.current = null
      }
    }, [])
    useEffect(renderStyle, [props.selected, props.showStops, props.labels])
    const theme = useRef(props.light)
    useEffect(() => {
      if (theme.current !== props.light) {
        theme.current = props.light
        map.current?.setStyle(style(props.light), { diff: false })
      }
    }, [props.light])
    return <div className="map" ref={host} aria-label="Karachi transit map" />
  },
)
