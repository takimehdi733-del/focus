export type NoiseColor = 'white' | 'pink' | 'brown' | 'green'
export type NatureSound = 'rain' | 'wind' | 'ocean' | 'fire' | 'night'
export type SoundSlot = NoiseColor | NatureSound
export type SoundSource = 'bundled' | 'freesound'

export interface SoundTrack {
  id: string
  title: string
  author: string
  license: string
  pageUrl: string
  duration: number
  url: string
  source: SoundSource
  gain: number
}

export const NOISE_SLOTS: NoiseColor[] = ['white', 'pink', 'brown', 'green']
export const NATURE_SLOTS: NatureSound[] = ['rain', 'wind', 'ocean', 'fire', 'night']
export const SOUND_SLOTS: SoundSlot[] = [...NOISE_SLOTS, ...NATURE_SLOTS]

export const SLOT_LABELS: Record<SoundSlot, string> = {
  white: 'White noise',
  pink: 'Pink noise',
  brown: 'Brown noise',
  green: 'Green noise',
  rain: 'Rain',
  wind: 'Wind',
  ocean: 'Ocean',
  fire: 'Fire',
  night: 'Night',
}

export function isNatureSlot(slot: SoundSlot): slot is NatureSound {
  return (NATURE_SLOTS as string[]).includes(slot)
}

export function isSoundSlot(value: unknown): value is SoundSlot {
  return typeof value === 'string' && (SOUND_SLOTS as string[]).includes(value)
}

function localSound(file: string): string {
  const base = import.meta.env.BASE_URL || './'
  return `${base.endsWith('/') ? base : `${base}/`}sounds/${file}`
}

function bundled(
  id: string,
  title: string,
  author: string,
  pageUrl: string,
  duration: number,
  file: string,
  gain: number,
): SoundTrack {
  return {
    id,
    title,
    author,
    license: 'Creative Commons 0',
    pageUrl,
    duration,
    url: localSound(file),
    source: 'bundled',
    gain,
  }
}

// CC0 recordings from Freesound, trimmed and loudness-normalized into
// short loops. The green loop is the same CC0 pink recording band-passed
// into the midrange. Credit links stay visible inside the Freesound panel.
export const NOISE_TRACKS: Record<NoiseColor, SoundTrack> = {
  white: bundled(
    '843519',
    'true white noise - one bit depth',
    'Timbre',
    'https://freesound.org/people/Timbre/sounds/843519/',
    30,
    'white.mp3',
    0.95,
  ),
  pink: bundled(
    '249314',
    'Pink Noise -20dBFS 30 Second',
    'JarredGibb',
    'https://freesound.org/people/JarredGibb/sounds/249314/',
    30,
    'pink.mp3',
    1,
  ),
  brown: bundled(
    '242513',
    'brownnoise.aiff',
    'Hinoirocks',
    'https://freesound.org/people/Hinoirocks/sounds/242513/',
    30,
    'brown.mp3',
    0.9,
  ),
  green: bundled(
    '249314-green',
    'Green noise (filtered CC0 pink)',
    'JarredGibb',
    'https://freesound.org/people/JarredGibb/sounds/249314/',
    30,
    'green.mp3',
    1,
  ),
}

export const NATURE_TRACKS: Record<NatureSound, SoundTrack> = {
  rain: bundled(
    '584945',
    'Rain Loop 1',
    'richwise',
    'https://freesound.org/people/richwise/sounds/584945/',
    45,
    'rain.mp3',
    0.95,
  ),
  wind: bundled(
    '444921',
    'Wind through trees (loop)',
    'NomadApe',
    'https://freesound.org/people/NomadApe/sounds/444921/',
    45,
    'wind.mp3',
    0.82,
  ),
  ocean: bundled(
    '621786',
    'sea loop.wav',
    'PospecStudio',
    'https://freesound.org/people/PospecStudio/sounds/621786/',
    40,
    'ocean.mp3',
    0.95,
  ),
  fire: bundled(
    '813328',
    'Crackling Flames (loop)',
    'NickTayloe',
    'https://freesound.org/people/NickTayloe/sounds/813328/',
    35,
    'fire.mp3',
    0.9,
  ),
  night: bundled(
    '637083',
    'Night crickets calm loop',
    'Nox_Sound',
    'https://freesound.org/people/Nox_Sound/sounds/637083/',
    40,
    'night.mp3',
    0.88,
  ),
}

/**
 * One-shot used when a timer reaches zero. It sits outside the mixer because
 * it should always be available, even when no background sound is enabled.
 */
export const COMPLETION_TRACK: SoundTrack = bundled(
  '100475',
  'saxophone weep',
  'iluppai',
  'https://freesound.org/people/iluppai/sounds/100475/',
  11.78,
  'completion-sax.mp3',
  1,
)

const cleaner = (value: unknown, max = 180): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''

/**
 * Custom tracks come from localStorage and then get fetched as audio, so
 * only accept a small, expected shape and a Freesound CDN URL.
 */
export function sanitizeCustomTrack(value: unknown): SoundTrack | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  const id = cleaner(raw.id, 40)
  const title = cleaner(raw.title)
  const author = cleaner(raw.author, 80)
  const pageUrl = cleaner(raw.pageUrl, 300)
  const url = typeof raw.url === 'string' ? raw.url : ''
  const duration = Number(raw.duration)
  const gain = Number(raw.gain)

  if (!id || !title || !author || !pageUrl) return null
  if (!pageUrl.startsWith('https://freesound.org/')) return null

  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'cdn.freesound.org') return null

  return {
    id,
    title,
    author,
    license: cleaner(raw.license, 60) || 'Creative Commons 0',
    pageUrl,
    duration: Number.isFinite(duration) && duration > 0 ? duration : 0,
    url: parsed.href,
    source: 'freesound',
    gain: Number.isFinite(gain) ? Math.min(1.15, Math.max(0.45, gain)) : 0.95,
  }
}
