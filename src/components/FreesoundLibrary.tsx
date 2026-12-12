import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { formatClock } from '../lib/format'
import {
  clearFreesoundKey,
  getFreesoundKey,
  saveFreesoundKey,
  searchFreesound,
} from '../lib/freesound'
import type { SoundSlot, SoundTrack } from '../lib/soundLibrary'
import {
  isSoundSlot,
  NATURE_SLOTS,
  NOISE_SLOTS,
  SLOT_LABELS,
} from '../lib/soundLibrary'

export interface ActiveTrack {
  slot: SoundSlot
  track: SoundTrack
  custom: boolean
}

function releasePlayer(player: HTMLAudioElement) {
  player.onended = null
  player.onerror = null
  player.pause()
  player.removeAttribute('src')
  player.load()
}

export function FreesoundLibrary({
  activeTracks,
  custom,
  master,
  onApply,
  onReset,
  onResetAll,
}: {
  activeTracks: ActiveTrack[]
  custom: Partial<Record<SoundSlot, SoundTrack>>
  master: number
  onApply: (slot: SoundSlot, track: SoundTrack) => void
  onReset: (slot: SoundSlot) => void
  onResetAll: () => void
}) {
  const [key, setKey] = useState(() => getFreesoundKey())
  const [savedKey, setSavedKey] = useState(() => getFreesoundKey())
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SoundTrack[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const previewRef = useRef<HTMLAudioElement | null>(null)

  useEffect(
    () => () => {
      const player = previewRef.current
      if (player) releasePlayer(player)
    },
    [],
  )

  const stopPreview = () => {
    const player = previewRef.current
    if (player) releasePlayer(player)
    previewRef.current = null
    setPreviewId(null)
  }

  const togglePreview = (track: SoundTrack) => {
    if (previewId === track.id) {
      stopPreview()
      return
    }
    stopPreview()
    setError(null)

    const player = new Audio(track.url)
    player.volume = Math.min(1, Math.max(0, master))
    player.onended = () => {
      previewRef.current = null
      setPreviewId(null)
    }
    player.onerror = () => {
      setError('Could not preview that recording.')
      stopPreview()
    }
    previewRef.current = player
    setPreviewId(track.id)
    player.play().catch(() => {
      setError('Could not preview that recording.')
      stopPreview()
    })
  }

  const saveKey = () => {
    const trimmed = key.trim()
    saveFreesoundKey(trimmed)
    setSavedKey(trimmed)
    setError(null)
    setMessage(trimmed ? 'API key saved in this browser only.' : 'API key removed.')
  }

  const forgetKey = () => {
    clearFreesoundKey()
    setKey('')
    setSavedKey('')
    setResults([])
    setError(null)
    setMessage('API key removed.')
  }

  const runSearch = async (event: FormEvent) => {
    event.preventDefault()
    if (!savedKey) {
      setError('Add a Freesound API key first, then search.')
      return
    }
    const clean = query.trim()
    if (!clean) {
      setError('Type a sound or mood to search.')
      return
    }

    setSearching(true)
    setError(null)
    setMessage(null)
    stopPreview()
    try {
      const found = await searchFreesound(clean, savedKey)
      setResults(found)
      if (found.length === 0) {
        setMessage('No CC0 loops matched. Try another word.')
      }
    } catch (searchError) {
      setResults([])
      setError(searchError instanceof Error ? searchError.message : 'Search failed.')
    } finally {
      setSearching(false)
    }
  }

  const applyTrack = (track: SoundTrack, slot: SoundSlot) => {
    stopPreview()
    onApply(slot, track)
    setError(null)
    setMessage(`“${track.title}” is now the ${SLOT_LABELS[slot].toLowerCase()}.`)
  }

  const resetSlot = (slot: SoundSlot) => {
    onReset(slot)
    setError(null)
    setMessage(`${SLOT_LABELS[slot]} is back to the bundled recording.`)
  }

  const resetAll = () => {
    onResetAll()
    setError(null)
    setMessage('All custom recordings were reset.')
  }

  const customCount = Object.keys(custom).length

  return (
    <details className="fs-library">
      <summary>
        <span className="fs-summary-main">
          <span className="micro">Freesound library</span>
          <span className="fs-summary-copy">
            8 CC0 field recordings · optional live search
          </span>
        </span>
        <span className="fs-summary-mark" aria-hidden="true">
          +
        </span>
      </summary>

      <div className="fs-body">
        <p className="fs-copy">
          The room ships with CC0 field recordings from Freesound. Add a free API key to
          search the full library and replace any layer. The key is kept in this browser
          and never sent anywhere except Freesound.
        </p>

        <div className="fs-key">
          <label className="fs-field">
            <span>API key</span>
            <input
              type="password"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder="Freesound API key"
              autoComplete="off"
              spellCheck={false}
              aria-label="Freesound API key"
            />
          </label>
          <div className="fs-key-actions">
            <button type="button" className="fs-btn" onClick={saveKey}>
              Save key
            </button>
            {savedKey ? (
              <button type="button" className="fs-btn is-quiet" onClick={forgetKey}>
                Forget
              </button>
            ) : null}
            <a
              className="fs-link"
              href="https://freesound.org/apiv2/apply"
              target="_blank"
              rel="noreferrer"
            >
              Get a free key
            </a>
          </div>
        </div>

        <form className="fs-search" onSubmit={runSearch}>
          <label className="fs-field">
            <span>Search CC0 recordings</span>
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="rain, wind, brown noise, fireplace…"
              aria-label="Search Freesound CC0 recordings"
            />
          </label>
          <button type="submit" className="fs-btn" disabled={searching}>
            {searching ? 'Searching…' : 'Search'}
          </button>
        </form>

        {error ? (
          <p className="fs-message is-error" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="fs-message" role="status">
            {message}
          </p>
        ) : null}

        {results.length > 0 ? (
          <ul className="fs-results">
            {results.map((track) => (
              <li className="fs-result" key={track.id}>
                <div className="fs-result-main">
                  <a
                    className="fs-result-title"
                    href={track.pageUrl}
                    target="_blank"
                    rel="noreferrer"
                    title={track.title}
                  >
                    {track.title}
                  </a>
                  <span className="fs-result-meta">
                    {track.author} · {formatClock(track.duration * 1000)} · CC0
                  </span>
                </div>
                <div className="fs-result-actions">
                  <button
                    type="button"
                    className={`fs-btn is-mini${previewId === track.id ? ' is-on' : ''}`}
                    onClick={() => togglePreview(track)}
                    aria-pressed={previewId === track.id}
                  >
                    {previewId === track.id ? 'Stop' : 'Preview'}
                  </button>
                  <select
                    className="fs-select"
                    value=""
                    aria-label={`Use ${track.title} as`}
                    onChange={(event) => {
                      const slot = event.currentTarget.value
                      if (isSoundSlot(slot)) applyTrack(track, slot)
                    }}
                  >
                    <option value="">Use as…</option>
                    <optgroup label="Noise">
                      {NOISE_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {SLOT_LABELS[slot]}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Nature">
                      {NATURE_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {SLOT_LABELS[slot]}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="fs-current">
          <div className="fs-current-head">
            <span className="micro">In this room</span>
            {customCount > 0 ? (
              <button type="button" className="fs-text" onClick={resetAll}>
                Reset all custom
              </button>
            ) : null}
          </div>

          {activeTracks.length === 0 ? (
            <p className="fs-empty">Nothing playing. Turn on a layer above to hear it.</p>
          ) : (
            <ul className="fs-current-list">
              {activeTracks.map(({ slot, track, custom: isCustom }) => (
                <li key={slot}>
                  <span className="fs-current-slot">{SLOT_LABELS[slot]}</span>
                  <span
                    className="fs-current-title"
                    title={`${track.title} by ${track.author}`}
                  >
                    {track.title}
                  </span>
                  <span className="fs-current-author">
                    {track.author}
                    {isCustom ? ' · custom' : ''}
                  </span>
                  {isCustom ? (
                    <button
                      type="button"
                      className="fs-text"
                      onClick={() => resetSlot(slot)}
                    >
                      Reset
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="fs-credit">
          Bundled loops are CC0 recordings from Freesound. Binaural and isochronic tones
          are generated in the browser. Search results are limited to CC0. See{' '}
          <a href="https://freesound.org/" target="_blank" rel="noreferrer">
            freesound.org
          </a>
          .
        </p>
      </div>
    </details>
  )
}
