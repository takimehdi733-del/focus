import { useState } from 'react'
import type { DisplaySettings } from '../types'
import type { useSound } from '../hooks/useSound'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { DEFAULT_DISPLAY } from '../lib/display'
import { formatDuration, longDate } from '../lib/format'
import { SessionPanel } from './SessionPanel'
import { CandlePanel } from './CandlePanel'
import { DisplaySettingsMenu } from './DisplaySettingsMenu'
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
  const [storedDisplay, setDisplay] = useLocalStorage<DisplaySettings>(
    'vanta.display.v1',
    DEFAULT_DISPLAY,
  )
  const display: DisplaySettings = { ...DEFAULT_DISPLAY, ...storedDisplay }

  const showTimer = display.layout !== 'candle'
  const showCandle = display.layout !== 'timer'

  return (
    <div className="view">
      <div className={`view-head${display.showHeading ? '' : ' is-minimal'}`}>
        {display.showHeading ? (
          <div>
            <p className="eyebrow">Focus room · 01</p>
            <h1 className="view-title">
              Do the quiet
              <br />
              work.
            </h1>
          </div>
        ) : (
          <p className="eyebrow">Focus room · 01</p>
        )}
        <div className="view-side">
          <div className="view-tools">
            {display.showHeading ? <span className="view-date">{longDate(today)}</span> : null}
            <DisplaySettingsMenu value={display} onChange={setDisplay} />
          </div>
          {display.showHeading ? (
            <>
              <div className="today-line">
                <span className="micro">Today</span>
                <b>{formatDuration(todayMs)}</b>
                <span className="today-sep">/</span>
                <span>{todayCount === 0 ? 'no sessions yet' : `${todayCount} ${todayCount === 1 ? 'session' : 'sessions'}`}</span>
              </div>
              <p className="view-sub">
                One timer. One candle. A room of sound. Nothing else asks for your attention.
              </p>
            </>
          ) : null}
        </div>
      </div>

      <div className={`focus-grid layout-${display.layout}`}>
        {showTimer ? (
          <SessionPanel
            display={display}
            allowTaskEdit={!showCandle}
            candleVisible={showCandle}
          />
        ) : null}
        {showCandle ? (
          <CandlePanel display={display} standalone={display.layout === 'candle'} />
        ) : null}
      </div>

      <SoundMixer sound={sound} />
    </div>
  )
}
