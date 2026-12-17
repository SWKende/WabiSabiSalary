import { useEffect, useRef } from 'react'
import { selectSettingsTab } from '../../utils/entrySheetHistory'
import './LedgerTabs.scss'

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

// Both ends follow the same curve in reverse. The leading edge first reaches
// across as a small drop while the trailing edge stays anchored to its icon.
function lensPath(t: number) {
  const left = 5 + 100 * smooth((t - 0.28) / 0.72)
  const right = 95 + 100 * smooth(t / 0.72)
  const height = (phase: number) => 23 - 15 * smooth(phase / 0.26) * smooth((0.55 - phase) / 0.29)
  const a = height(1 - t)
  const b = height(t)
  // Flat sides at rest, rounding into a drop as each end narrows.
  const corner = (h: number) => Math.min(h, 15)
  const ca = corner(a)
  const cb = corner(b)
  const x1 = left + ca
  const x2 = right - cb
  const mid = (x1 + x2) / 2
  return `M ${left} ${29 - a + ca}
    Q ${left} ${29 - a} ${x1} ${29 - a}
    C ${mid} ${29 - a} ${mid} ${29 - b} ${x2} ${29 - b}
    Q ${right} ${29 - b} ${right} ${29 - b + cb}
    V ${29 + b - cb}
    Q ${right} ${29 + b} ${x2} ${29 + b}
    C ${mid} ${29 + b} ${mid} ${29 + a} ${x1} ${29 + a}
    Q ${left} ${29 + a} ${left} ${29 + a - ca} Z`
}

function TabLens({ settings }: { settings: boolean }) {
  const path = useRef<SVGPathElement>(null)
  const progress = useRef(Number(settings))
  const initial = useRef(lensPath(progress.current))

  useEffect(() => {
    const lens = path.current
    const from = progress.current
    const to = Number(settings)
    if (!lens || from === to) return
    if (!window.requestAnimationFrame || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      progress.current = to
      lens.setAttribute('d', lensPath(to))
      return
    }

    // Reversing mid-gesture retraces the current shape without jumping.
    const start = performance.now()
    const duration = 430 * Math.abs(to - from)
    let frame: number
    const step = (now: number) => {
      const elapsed = Math.min(1, Math.max(0, (now - start) / duration))
      progress.current = from + (to - from) * elapsed
      lens.setAttribute('d', lensPath(progress.current))
      if (elapsed < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [settings])

  return (
    <svg className='tab-lens' viewBox='0 0 200 58' preserveAspectRatio='none' aria-hidden='true'>
      <path ref={path} d={initial.current} />
    </svg>
  )
}

export default function LedgerTabs({ settings }: { settings: boolean }) {
  return (
    <div className='ledger-tabs' role='tablist' aria-label='主功能'
      onKeyDown={event => {
        const key = event.key
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
        event.preventDefault()
        const next = key === 'End' || (key !== 'Home' && !settings)
        event.currentTarget.querySelectorAll('button')[Number(next)].focus({ preventScroll: true })
        selectSettingsTab(next)
      }}>
      <TabLens settings={settings} />
      <button type='button' role='tab' id='home-tab' aria-label='首頁' aria-controls='home-panel'
        aria-selected={!settings} tabIndex={settings ? -1 : 0} onClick={() => selectSettingsTab(false)}>
        <svg viewBox='0 0 24 24' aria-hidden='true'>
          <path d='M3.5 10.8Q3.5 9.9 4.2 9.3L10.7 3.7Q12 2.55 13.3 3.7L19.8 9.3Q20.5 9.9 20.5 10.8V19Q20.5 21 18.5 21H14.6V15.3Q14.6 14.2 13.5 14.2H10.5Q9.4 14.2 9.4 15.3V21H5.5Q3.5 21 3.5 19Z' />
        </svg>
      </button>
      <button type='button' role='tab' id='settings-tab' aria-label='記帳設定' aria-controls='settings-panel'
        aria-selected={settings} tabIndex={settings ? 0 : -1} onClick={() => selectSettingsTab(true)}>
        <svg viewBox='0 0 24 24' aria-hidden='true'>
          <circle cx='12' cy='7' r='4' />
          <path d='M4.2 19.5C4.2 15.9 7.5 13.7 12 13.7S19.8 15.9 19.8 19.5Q19.8 21 18 21H6Q4.2 21 4.2 19.5Z' />
        </svg>
      </button>
    </div>
  )
}
