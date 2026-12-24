import { useSyncExternalStore } from 'react'
const subs = new Set<() => void>()
let light = !matchMedia('(prefers-color-scheme: dark)').matches
try { const s = localStorage.getItem('manzil-theme'); if (s) light = s === 'light' } catch {}
const apply = () => (document.documentElement.dataset.theme = light ? 'light' : 'dark')
apply()
export function toggleTheme() {
  light = !light
  apply()
  try { localStorage.setItem('manzil-theme', light ? 'light' : 'dark') } catch {}
  subs.forEach((f) => f())
}
export const useLight = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => light)
export function ThemeButton() {
  const isLight = useLight()
  return <button className="themeBtn" onClick={toggleTheme}>{isLight ? 'Dark mode' : 'Light mode'}</button>
}
