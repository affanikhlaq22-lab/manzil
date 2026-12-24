// Riders are told when a bus stops, and why once the driver answers.
import { useEffect, useState } from 'react'
import { account } from './auth'
import { useHub } from './hub'

export function RiderAlert() {
  const hub = useHub()
  const [hidden, setHidden] = useState('')
  const stop = hub.stops.find((x) => x.status !== 'Cleared' && Date.now() - x.at < 2 * 3600000)
  const key = stop ? stop.id + (stop.reason || '') : ''
  const show = !!stop && key !== hidden && account()?.role !== 'Driver' && location.hash !== '#rescue'
  useEffect(() => { if (show) navigator.vibrate?.(250) }, [key, show])
  if (!show) return null
  return (
    <div className="riderAlert" role="alert">
      <span><b>{stop.bus.split(' ')[0]} bus {stop.plate} has stopped</b><small>{stop.reason ? 'Reason: ' + stop.reason : 'Waiting for the driver to give a reason'}</small></span>
      <button aria-label="Close alert" onClick={() => setHidden(key)}>✕</button>
    </div>
  )
}
