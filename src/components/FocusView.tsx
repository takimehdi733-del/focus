import { useState } from 'react'
import type { useSound } from '../hooks/useSound'
import { formatDuration, longDate } from '../lib/format'
import { SessionPanel } from './SessionPanel'
import { CandlePanel } from './CandlePanel'
import { SoundMixer } from './SoundMixer'

export function FocusView({
  todayMs,
  todayCount,
  sound,
}: {
  todayMs: number
  todayCount: number
  sound: ReturnType<typeof useSound>
}) {
  const [today] = useState(() => new Date())

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <p className="eyebrow">Focus room · 01</p>
          <h1 className="view-title">
            Do the quiet
            <br />
            work.
          </h1>
        </div>
        <div className="view-side">
          <span className="view-date">{longDate(today)}</span>
          <div className="today-line">
            <span className="micro">Today</span>
            <b>{formatDuration(todayMs)}</b>
            <span className="today-sep">/</span>
            <span>{todayCount === 0 ? 'no sessions yet' : `${todayCount} ${todayCount === 1 ? 'session' : 'sessions'}`}</span>
          </div>
          <p className="view-sub">
            One timer. One candle. A room of sound. Nothing else asks for your attention.
          </p>
        </div>
      </div>

      <div className="focus-grid">
        <SessionPanel />
        <CandlePanel />
      </div>

      <SoundMixer
        settings={sound.settings}
        setSettings={sound.setSettings}
        stopAll={sound.stopAll}
        active={sound.active}
      />
    </div>
  )
}
