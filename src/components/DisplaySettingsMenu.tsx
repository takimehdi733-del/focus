import { useEffect, useRef, useState } from 'react'
import type { DisplaySettings, FocusLayout } from '../types'
import { DEFAULT_DISPLAY } from '../lib/display'
import { IconClose, IconSliders } from './Icons'

const LAYOUTS: Array<{ id: FocusLayout; label: string; note: string }> = [
  { id: 'split', label: 'Split', note: 'Time and candle' },
  { id: 'timer', label: 'Time', note: 'Clock only' },
  { id: 'candle', label: 'Candle', note: 'Wick only' },
  { id: 'stack', label: 'Stack', note: 'One above the other' },
]

const SWITCHES: Array<{
  key: 'showHeading' | 'showTasks' | 'showHints' | 'showModes'
  label: string
  note: string
}> = [
  { key: 'showHeading', label: 'Page heading', note: 'The big title, date and daily total' },
  { key: 'showTasks', label: 'Task prompt', note: 'The line for what you are finishing' },
  { key: 'showHints', label: 'Helper notes', note: 'Small guidance under the clock and candle' },
  { key: 'showModes', label: 'Mode switcher', note: 'Timer, pomodoro, chrono and flowtime tabs' },
]

export function DisplaySettingsMenu({
  value,
  onChange,
}: {
  value: DisplaySettings
  onChange: (next: DisplaySettings) => void
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const fitMenu = () => {
      const wrap = wrapRef.current
      const menu = menuRef.current
      if (!wrap || !menu) return
      const rect = wrap.getBoundingClientRect()
      const available = window.innerHeight - rect.bottom - 24
      menu.style.maxHeight = `${Math.max(200, Math.floor(available))}px`
    }

    fitMenu()
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', fitMenu)
    window.addEventListener('scroll', fitMenu, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', fitMenu)
      window.removeEventListener('scroll', fitMenu)
    }
  }, [open])

  return (
    <div className="display-wrap" ref={wrapRef}>
      <button
        className={`display-trigger${open ? ' is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="display-settings"
      >
        <IconSliders />
        <span>Display</span>
      </button>

      {open ? (
        <div
          className="display-menu"
          id="display-settings"
          role="dialog"
          aria-label="Display settings"
          ref={menuRef}
        >
          <div className="display-menu-head">
            <div>
              <p className="micro">Display</p>
              <h2>Shape the room</h2>
            </div>
            <button className="display-close" onClick={() => setOpen(false)} aria-label="Close display settings">
              <IconClose />
            </button>
          </div>

          <fieldset className="display-section">
            <legend className="micro">Layout</legend>
            <div className="display-layouts">
              {LAYOUTS.map((layout) => (
                <button
                  key={layout.id}
                  className={`display-option${value.layout === layout.id ? ' is-active' : ''}`}
                  onClick={() => onChange({ ...value, layout: layout.id })}
                  aria-pressed={value.layout === layout.id}
                >
                  <span className={`layout-glyph glyph-${layout.id}`} aria-hidden="true">
                    <i />
                    <i />
                  </span>
                  <span className="display-option-label">{layout.label}</span>
                  <span className="display-option-note">{layout.note}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="display-section">
            <legend className="micro">On screen</legend>
            <div className="display-switches">
              {SWITCHES.map((item) => (
                <label className="display-switch" key={item.key}>
                  <span>
                    <b>{item.label}</b>
                    <small>{item.note}</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={value[item.key]}
                    onChange={(event) =>
                      onChange({ ...value, [item.key]: event.target.checked })
                    }
                  />
                </label>
              ))}
            </div>
          </fieldset>

          <button className="display-reset" onClick={() => onChange(DEFAULT_DISPLAY)}>
            Reset display
          </button>
        </div>
      ) : null}
    </div>
  )
}
