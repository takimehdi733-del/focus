import { useCallback, useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { audio } from '../lib/audio'
import type { NatureSound, NoiseColor, SampleStatus } from '../lib/audio'
import type { SoundSlot, SoundTrack } from '../lib/soundLibrary'
import {
  isNatureSlot,
  isSoundSlot,
  NATURE_SLOTS,
  NATURE_TRACKS,
  NOISE_SLOTS,
  NOISE_TRACKS,
  sanitizeCustomTrack,
} from '../lib/soundLibrary'
import { readJSON, writeJSON } from './useLocalStorage'

export interface SoundSettings {
  master: number
  noise: {
    on: boolean
    color: NoiseColor
    volumes: Record<NoiseColor, number>
  }
  nature: {
    on: boolean
    sounds: NatureSound[]
    volumes: Record<NatureSound, number>
  }
  binaural: { on: boolean; carrier: number; beat: number; volume: number }
  iso: { on: boolean; rate: number; tone: number; volume: number }
  custom: Partial<Record<SoundSlot, SoundTrack>>
}

export const NOISE_COLORS: Array<{ id: NoiseColor; label: string; hint: string }> = [
  { id: 'white', label: 'White', hint: 'even · bright' },
  { id: 'pink', label: 'Pink', hint: 'soft · balanced' },
  { id: 'brown', label: 'Brown', hint: 'warm · deep' },
  { id: 'green', label: 'Green', hint: 'mid · grounded' },
]

export const NATURE_SOUNDS: Array<{ id: NatureSound; label: string }> = [
  { id: 'rain', label: 'Rain' },
  { id: 'wind', label: 'Wind' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'fire', label: 'Fire' },
  { id: 'night', label: 'Night' },
]

export const BINAURAL_PRESETS = [
  { label: 'Delta', beat: 2.5 },
  { label: 'Theta', beat: 6 },
  { label: 'Alpha', beat: 10 },
  { label: 'Beta', beat: 16 },
  { label: 'Gamma', beat: 40 },
]

const STORAGE_KEY = 'vanta.sound.v1'

const DEFAULT_NOISE_VOLUMES: Record<NoiseColor, number> = {
  white: 0.5,
  pink: 0.5,
  brown: 0.5,
  green: 0.5,
}

const DEFAULT_NATURE_VOLUMES: Record<NatureSound, number> = {
  rain: 0.6,
  wind: 0.6,
  ocean: 0.6,
  fire: 0.6,
  night: 0.6,
}

export const DEFAULT_SOUND: SoundSettings = {
  master: 0.7,
  noise: { on: false, color: 'pink', volumes: DEFAULT_NOISE_VOLUMES },
  nature: { on: false, sounds: ['rain'], volumes: DEFAULT_NATURE_VOLUMES },
  binaural: { on: false, carrier: 200, beat: 10, volume: 0.4 },
  iso: { on: false, rate: 8, tone: 220, volume: 0.35 },
  custom: {},
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

type PartialSound = {
  master?: number
  noise?: {
    on?: boolean
    color?: unknown
    volume?: number
    volumes?: Partial<Record<NoiseColor, number>>
  }
  nature?: {
    on?: boolean
    sounds?: unknown
    volume?: number
    volumes?: Partial<Record<NatureSound, number>>
  }
  binaural?: Partial<SoundSettings['binaural']>
  iso?: Partial<SoundSettings['iso']>
  custom?: unknown
}

/**
 * Fill every slot with its saved level, or with the single level used by the
 * older shared-volume settings shape.
 */
function readVolumes<K extends string>(
  saved: Partial<Record<K, number>> | undefined,
  keys: readonly K[],
  fallback: number,
): Record<K, number> {
  const volumes = {} as Record<K, number>
  for (const key of keys) {
    volumes[key] = clamp(saved?.[key] ?? fallback, 0, 1, fallback)
  }
  return volumes
}

function loadSound(): SoundSettings {
  const raw = readJSON<PartialSound | null>(STORAGE_KEY, null)
  if (!raw) return DEFAULT_SOUND

  const noise = raw.noise ?? {}
  const nature = raw.nature ?? {}
  const binaural = raw.binaural ?? {}
  const iso = raw.iso ?? {}

  const savedSounds = Array.isArray(nature.sounds) ? nature.sounds : []
  const validSounds = savedSounds.filter((sound): sound is NatureSound =>
    NATURE_SLOTS.includes(sound as NatureSound),
  )

  const legacyNoiseVolume = clamp(noise.volume ?? 0.5, 0, 1, 0.5)
  const legacyNatureVolume = clamp(nature.volume ?? 0.6, 0, 1, 0.6)

  const custom: Partial<Record<SoundSlot, SoundTrack>> = {}
  const savedCustom =
    raw.custom && typeof raw.custom === 'object'
      ? (raw.custom as Record<string, unknown>)
      : {}
  for (const [slot, value] of Object.entries(savedCustom)) {
    if (!isSoundSlot(slot)) continue
    const track = sanitizeCustomTrack(value)
    if (track) custom[slot] = track
  }

  return {
    master: clamp(raw.master ?? DEFAULT_SOUND.master, 0, 1, DEFAULT_SOUND.master),
    // Never autoplay audio on a fresh page load. The state is intentionally silenced.
    noise: {
      on: false,
      color: NOISE_SLOTS.includes(noise.color as NoiseColor)
        ? (noise.color as NoiseColor)
        : DEFAULT_SOUND.noise.color,
      volumes: readVolumes(noise.volumes, NOISE_SLOTS, legacyNoiseVolume),
    },
    nature: {
      on: false,
      sounds: validSounds.length > 0 ? validSounds : DEFAULT_SOUND.nature.sounds,
      volumes: readVolumes(nature.volumes, NATURE_SLOTS, legacyNatureVolume),
    },
    binaural: {
      on: false,
      carrier: clamp(binaural.carrier ?? DEFAULT_SOUND.binaural.carrier, 80, 500, DEFAULT_SOUND.binaural.carrier),
      beat: clamp(binaural.beat ?? DEFAULT_SOUND.binaural.beat, 1, 40, DEFAULT_SOUND.binaural.beat),
      volume: clamp(binaural.volume ?? DEFAULT_SOUND.binaural.volume, 0, 1, DEFAULT_SOUND.binaural.volume),
    },
    iso: {
      on: false,
      rate: clamp(iso.rate ?? DEFAULT_SOUND.iso.rate, 1, 20, DEFAULT_SOUND.iso.rate),
      tone: clamp(iso.tone ?? DEFAULT_SOUND.iso.tone, 100, 600, DEFAULT_SOUND.iso.tone),
      volume: clamp(iso.volume ?? DEFAULT_SOUND.iso.volume, 0, 1, DEFAULT_SOUND.iso.volume),
    },
    custom,
  }
}

export function useSound(): {
  settings: SoundSettings
  setSettings: Dispatch<SetStateAction<SoundSettings>>
  stopAll: () => void
  active: boolean
  sampleStatus: SampleStatus
  applyTrack: (slot: SoundSlot, track: SoundTrack) => void
  resetTrack: (slot: SoundSlot) => void
  resetAllTracks: () => void
} {
  const [settings, setSettings] = useState<SoundSettings>(loadSound)
  const [sampleStatus, setSampleStatus] = useState<SampleStatus>({
    loading: false,
    error: null,
  })

  useEffect(() => audio.subscribeStatus(setSampleStatus), [])

  useEffect(() => {
    writeJSON(STORAGE_KEY, settings)
  }, [settings])

  useEffect(() => {
    audio.setMaster(settings.master)

    const noiseTrack =
      settings.custom[settings.noise.color] ?? NOISE_TRACKS[settings.noise.color]
    audio.setNoise(
      settings.noise.on,
      settings.noise.color,
      settings.noise.volumes[settings.noise.color],
      noiseTrack,
    )

    const natureLayers = settings.nature.sounds.map((sound) => ({
      sound,
      track: settings.custom[sound] ?? NATURE_TRACKS[sound],
      volume: settings.nature.volumes[sound],
    }))
    audio.setNature(settings.nature.on ? natureLayers : [])

    audio.setBinaural(
      settings.binaural.on,
      settings.binaural.carrier,
      settings.binaural.beat,
      settings.binaural.volume,
    )
    audio.setIsochronic(
      settings.iso.on,
      settings.iso.rate,
      settings.iso.tone,
      settings.iso.volume,
    )
  }, [settings])

  const stopAll = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      noise: { ...prev.noise, on: false },
      nature: { ...prev.nature, on: false },
      binaural: { ...prev.binaural, on: false },
      iso: { ...prev.iso, on: false },
    }))
  }, [])

  const applyTrack = useCallback((slot: SoundSlot, track: SoundTrack) => {
    setSettings((prev) => {
      const custom = { ...prev.custom, [slot]: track }
      if (isNatureSlot(slot)) {
        const sounds = prev.nature.sounds.includes(slot)
          ? prev.nature.sounds
          : [...prev.nature.sounds, slot]
        return { ...prev, custom, nature: { ...prev.nature, on: true, sounds } }
      }
      return { ...prev, custom, noise: { ...prev.noise, on: true, color: slot } }
    })
  }, [])

  const resetTrack = useCallback((slot: SoundSlot) => {
    setSettings((prev) => {
      if (!prev.custom[slot]) return prev
      const custom = { ...prev.custom }
      delete custom[slot]
      return { ...prev, custom }
    })
  }, [])

  const resetAllTracks = useCallback(() => {
    setSettings((prev) =>
      Object.keys(prev.custom).length === 0 ? prev : { ...prev, custom: {} },
    )
  }, [])

  const active =
    settings.noise.on ||
    settings.nature.on ||
    settings.binaural.on ||
    settings.iso.on

  return {
    settings,
    setSettings,
    stopAll,
    active,
    sampleStatus,
    applyTrack,
    resetTrack,
    resetAllTracks,
  }
}
