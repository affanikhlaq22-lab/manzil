import { useEffect, useState } from 'react'
import './splash.css'

const star = Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 ? 6 : 9.5, a = (i * Math.PI) / 8
  return (48 + r * Math.sin(a)).toFixed(2) + ' ' + (21 - r * Math.cos(a)).toFixed(2)
}).join('L')
const seen = () => { try { return !!sessionStorage.getItem('manzil-splash') } catch { return false } }

export function Splash() {
  const [on, setOn] = useState(() => !seen())
  const close = () => {
    try { sessionStorage.setItem('manzil-splash', '1') } catch {}
    setOn(false)
  }
  useEffect(() => {
    if (!on) return
    const t = setTimeout(close, 2600)
    return () => clearTimeout(t)
  }, [on])
  if (!on) return null
  return (
    <div className="splash" onClick={close}>
      <svg viewBox="0 0 96 96" aria-hidden="true">
        <g className="bus">
          <path className="ink" d="M24 8h48a12 12 0 0 1 12 12v58H12V20A12 12 0 0 1 24 8ZM6 38h6v14H6zM84 38h6v14h-6zM18 78h14v10H18zM64 78h14v10H64z" />
          <path className="paper" d="M20 36h26v22H20zM50 36h26v22H50zM34 66h28v4H34z" />
          <circle className="lamp" cx="24" cy="68" r="4.5" /><circle className="lamp" cx="72" cy="68" r="4.5" />
          <path className="ajrakStar" d={'M' + star + 'Z'} />
        </g>
      </svg>
      <h1>Manzil <span lang="ur">منزل</span></h1>
      <p>Know your bus. Know your way.</p>
      <i />
    </div>
  )
}
