import type { useSound } from '../hooks/useSound'
import {
  BINAURAL_PRESETS,
  NATURE_SOUNDS,
  NOISE_COLORS,
} from '../hooks/useSound'
import type { NatureSound, NoiseColor } from '../lib/audio'
import { NATURE_TRACKS, NOISE_TRACKS } from '../lib/soundLibrary'
import type { ActiveTrack } from './FreesoundLibrary'
import { FreesoundLibrary } from './FreesoundLibrary'
import { IconHeadphones } from './Icons'

function Range({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  disabled = false,
  percent = false,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  onChange: (value: number) => void
  disabled?: boolean
  percent?: boolean
}) {
  return (
    <label className={`range${disabled ? ' is-disabled' : ''}`}>
      <span className="range-head">
        <span>{label}</span>
        <b>
          {percent
            ? Math.round(value * 100)
            : Number.isInteger(value)
              ? value
              : value.toFixed(1)}
          {unit}
        </b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        disabled={disabled}
      />
    </label>
  )
}

function Switch({
  on,
  label,
  onChange,
}: {
  on: boolean
  label: string
  onChange: () => void
}) {
  return (
    <button
      className={`switch${on ? ' is-on' : ''}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
    >
      <span />
    </button>
  )
}

export function SoundMixer({ sound }: { sound: ReturnType<typeof useSound> }) {
  const {
    settings,
    setSettings,
    stopAll,
    active,
    sampleStatus,
    applyTrack,
    resetTrack,
    resetAllTracks,
  } = sound

  const toggleNoise = (color: NoiseColor) => {
    setSettings((prev) => {
      const same = prev.noise.on && prev.noise.color === color
      return {
        ...prev,
        noise: { ...prev.noise, color, on: !same },
      }
    })
  }

  const toggleNoiseSwitch = () => {
    setSettings((prev) => ({
      ...prev,
      noise: { ...prev.noise, on: !prev.noise.on },
    }))
  }

  const toggleNature = (soundId: NatureSound) => {
    setSettings((prev) => {
      const has = prev.nature.sounds.includes(soundId)
      const sounds = has
        ? prev.nature.sounds.filter((item) => item !== soundId)
        : [...prev.nature.sounds, soundId]
      return {
        ...prev,
        nature: { ...prev.nature, sounds, on: sounds.length > 0 },
      }
    })
  }

  const toggleNatureSwitch = () => {
    setSettings((prev) => {
      if (prev.nature.on) return { ...prev, nature: { ...prev.nature, on: false } }
      return {
        ...prev,
        nature: {
          ...prev.nature,
          on: true,
          sounds: prev.nature.sounds.length > 0 ? prev.nature.sounds : ['rain'],
        },
      }
    })
  }

  const binaural = settings.binaural
  const beatLow = Math.max(20, Math.round(binaural.carrier - binaural.beat / 2))
  const beatHigh = Math.round(binaural.carrier + binaural.beat / 2)

  const noiseTrack =
    settings.custom[settings.noise.color] ?? NOISE_TRACKS[settings.noise.color]
  const natureTracks = settings.nature.sounds.map((id) => ({
    id,
    track: settings.custom[id] ?? NATURE_TRACKS[id],
    custom: Boolean(settings.custom[id]),
  }))

  const activeTracks: ActiveTrack[] = []
  if (settings.noise.on) {
    activeTracks.push({
      slot: settings.noise.color,
      track: noiseTrack,
      custom: Boolean(settings.custom[settings.noise.color]),
    })
  }
  if (settings.nature.on) {
    for (const item of natureTracks) {
      activeTracks.push({
        slot: item.id,
        track: item.track,
        custom: item.custom,
      })
    }
  }

  return (
    <section className="panel sound-panel" id="sound" aria-labelledby="sound-heading">
      <div className="sound-head">
        <div>
          <p className="micro">Sound / environment</p>
          <h2 className="panel-title" id="sound-heading">
            Build the room.
          </h2>
        </div>
        <div className="master-control">
          <span className="micro">Master</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={settings.master}
            onChange={(event) =>
              setSettings((prev) => ({ ...prev, master: Number(event.target.value) }))
            }
            aria-label="Master volume"
          />
          <span className="master-value">{Math.round(settings.master * 100)}</span>
          <button className="silence-btn" onClick={stopAll} disabled={!active}>
            Silence
          </button>
        </div>
      </div>

      <div className="sound-grid">
        <div className="sound-group">
          <div className="group-head">
            <span className="micro">01 · Noise color</span>
            <Switch on={settings.noise.on} label="Noise" onChange={toggleNoiseSwitch} />
          </div>
          <div className="chips">
            {NOISE_COLORS.map((color) => (
              <button
                key={color.id}
                className={`chip${
                  settings.noise.on && settings.noise.color === color.id ? ' is-on' : ''
                }`}
                onClick={() => toggleNoise(color.id)}
                aria-pressed={settings.noise.on && settings.noise.color === color.id}
              >
                <i className={`swatch swatch-${color.id}`} />
                {color.label}
              </button>
            ))}
          </div>
          <p className="group-hint">
            {NOISE_COLORS.find((color) => color.id === settings.noise.color)?.hint}
          </p>
          <p
            className="track-line"
            title={`${noiseTrack.title} by ${noiseTrack.author} · CC0`}
          >
            <span>
              {noiseTrack.title} · {noiseTrack.author}
            </span>
            {settings.custom[settings.noise.color] ? (
              <button
                type="button"
                className="track-reset"
                onClick={() => resetTrack(settings.noise.color)}
              >
                reset
              </button>
            ) : null}
          </p>
          <Range
            label="Level"
            value={settings.noise.volume}
            min={0}
            max={1}
            step={0.01}
            unit="%"
            percent
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                noise: { ...prev.noise, volume: value },
              }))
            }
          />
        </div>

        <div className="sound-group">
          <div className="group-head">
            <span className="micro">02 · Natural sounds</span>
            <Switch on={settings.nature.on} label="Natural sounds" onChange={toggleNatureSwitch} />
          </div>
          <div className="chips">
            {NATURE_SOUNDS.map((soundItem) => (
              <button
                key={soundItem.id}
                className={`chip${settings.nature.sounds.includes(soundItem.id) ? ' is-on' : ''}`}
                onClick={() => toggleNature(soundItem.id)}
                aria-pressed={settings.nature.sounds.includes(soundItem.id)}
              >
                {soundItem.label}
              </button>
            ))}
          </div>
          <p className="group-hint">Layer as many as you like.</p>
          <p
            className="track-line"
            title={natureTracks
              .map((item) => `${item.track.title} by ${item.track.author}`)
              .join(' · ')}
          >
            {natureTracks.length === 0
              ? 'Choose a recording.'
              : natureTracks.map((item) => item.track.title).join(' · ')}
          </p>
          <Range
            label="Level"
            value={settings.nature.volume}
            min={0}
            max={1}
            step={0.01}
            unit="%"
            percent
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                nature: { ...prev.nature, volume: value },
              }))
            }
          />
        </div>

        <div className="sound-group">
          <div className="group-head">
            <span className="micro">03 · Binaural beats</span>
            <Switch
              on={binaural.on}
              label="Binaural beats"
              onChange={() =>
                setSettings((prev) => ({
                  ...prev,
                  binaural: { ...prev.binaural, on: !prev.binaural.on },
                }))
              }
            />
          </div>
          <div className="chips">
            {BINAURAL_PRESETS.map((preset) => (
              <button
                key={preset.label}
                className={`chip${
                  binaural.on && Math.abs(binaural.beat - preset.beat) < 0.01 ? ' is-on' : ''
                }`}
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    binaural: { ...prev.binaural, beat: preset.beat, on: true },
                  }))
                }
                aria-pressed={binaural.on && Math.abs(binaural.beat - preset.beat) < 0.01}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="group-hint">
            {beatLow} Hz left · {beatHigh} Hz right
          </p>
          <Range
            label="Beat"
            value={binaural.beat}
            min={1}
            max={40}
            step={0.5}
            unit=" Hz"
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                binaural: { ...prev.binaural, beat: value },
              }))
            }
          />
          <Range
            label="Carrier"
            value={binaural.carrier}
            min={80}
            max={400}
            step={5}
            unit=" Hz"
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                binaural: { ...prev.binaural, carrier: value },
              }))
            }
          />
          <Range
            label="Level"
            value={binaural.volume}
            min={0}
            max={1}
            step={0.01}
            unit="%"
            percent
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                binaural: { ...prev.binaural, volume: value },
              }))
            }
          />
        </div>

        <div className="sound-group">
          <div className="group-head">
            <span className="micro">04 · Isochronic tones</span>
            <Switch
              on={settings.iso.on}
              label="Isochronic tones"
              onChange={() =>
                setSettings((prev) => ({
                  ...prev,
                  iso: { ...prev.iso, on: !prev.iso.on },
                }))
              }
            />
          </div>
          <div className="chips">
            {[4, 8, 10, 14].map((rate) => (
              <button
                key={rate}
                className={`chip${
                  settings.iso.on && Math.abs(settings.iso.rate - rate) < 0.01 ? ' is-on' : ''
                }`}
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    iso: { ...prev.iso, rate, on: true },
                  }))
                }
                aria-pressed={settings.iso.on && Math.abs(settings.iso.rate - rate) < 0.01}
              >
                {rate} Hz
              </button>
            ))}
          </div>
          <p className="group-hint">A clean pulse. No headphones needed.</p>
          <Range
            label="Pulse"
            value={settings.iso.rate}
            min={1}
            max={20}
            step={0.5}
            unit=" Hz"
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                iso: { ...prev.iso, rate: value },
              }))
            }
          />
          <Range
            label="Tone"
            value={settings.iso.tone}
            min={100}
            max={600}
            step={5}
            unit=" Hz"
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                iso: { ...prev.iso, tone: value },
              }))
            }
          />
          <Range
            label="Level"
            value={settings.iso.volume}
            min={0}
            max={1}
            step={0.01}
            unit="%"
            percent
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                iso: { ...prev.iso, volume: value },
              }))
            }
          />
        </div>
      </div>

      {sampleStatus.loading || sampleStatus.error ? (
        <div className="sound-status" role="status" aria-live="polite">
          {sampleStatus.loading ? <span>Loading Freesound recordings…</span> : null}
          {sampleStatus.error ? (
            <span className="sound-error">{sampleStatus.error}</span>
          ) : null}
        </div>
      ) : null}

      <FreesoundLibrary
        activeTracks={activeTracks}
        custom={settings.custom}
        master={settings.master}
        onApply={applyTrack}
        onReset={resetTrack}
        onResetAll={resetAllTracks}
      />

      <div className="sound-note">
        <IconHeadphones />
        <p>
          The bundled loops are CC0 field recordings from Freesound. Binaural beats need
          headphones; binaural and isochronic tones are generated in your browser. Add a
          free Freesound API key above to swap in any CC0 recording.
        </p>
      </div>
    </section>
  )
}
