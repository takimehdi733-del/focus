import type { SoundTrack } from './soundLibrary'

const KEY_STORAGE = 'vanta.freesound.key'

export function getFreesoundKey(): string {
  try {
    return window.localStorage.getItem(KEY_STORAGE) ?? ''
  } catch {
    return ''
  }
}

export function saveFreesoundKey(key: string): void {
  try {
    const trimmed = key.trim()
    if (trimmed) window.localStorage.setItem(KEY_STORAGE, trimmed)
    else window.localStorage.removeItem(KEY_STORAGE)
  } catch {
    // storage may be unavailable
  }
}

export function clearFreesoundKey(): void {
  try {
    window.localStorage.removeItem(KEY_STORAGE)
  } catch {
    // storage may be unavailable
  }
}

interface ApiSound {
  id?: number
  name?: string
  username?: string
  license?: string
  duration?: number
  url?: string
  previews?: Record<string, string>
}

interface ApiResponse {
  results?: ApiSound[]
}

function apiPageUrl(sound: ApiSound): string {
  const id = sound.id
  const user = sound.username
  if (typeof id === 'number' && user) {
    return `https://freesound.org/people/${encodeURIComponent(user)}/sounds/${id}/`
  }
  if (typeof sound.url === 'string' && sound.url.startsWith('https://freesound.org/')) {
    return sound.url
  }
  return ''
}

export async function searchFreesound(query: string, token: string): Promise<SoundTrack[]> {
  const cleanQuery = query.trim()
  if (!cleanQuery) throw new Error('Type something to search.')
  if (!token.trim()) throw new Error('Add a Freesound API key first.')

  const params = new URLSearchParams({
    query: cleanQuery,
    filter: 'license:"Creative Commons 0"',
    sort: 'rating_desc',
    page_size: '12',
    fields: 'id,name,username,license,duration,previews,url',
  })

  let response: Response
  try {
    response = await fetch(`https://freesound.org/apiv2/search/text/?${params}`, {
      headers: { Authorization: `Token ${token.trim()}` },
    })
  } catch {
    throw new Error('Could not reach Freesound. Check your connection.')
  }

  if (response.status === 401) {
    throw new Error('That API key was rejected. Check it and try again.')
  }
  if (response.status === 429) {
    throw new Error('Freesound rate limit reached. Wait a moment and retry.')
  }
  if (!response.ok) {
    throw new Error(`Freesound returned ${response.status}. Try again.`)
  }

  const data = (await response.json()) as ApiResponse
  const results: SoundTrack[] = []

  for (const sound of data.results ?? []) {
    if (
      typeof sound.id !== 'number' ||
      !sound.name ||
      !sound.username ||
      (sound.license && sound.license !== 'Creative Commons 0')
    ) {
      continue
    }

    const previews = sound.previews ?? {}
    const url =
      previews['preview-hq-mp3'] ??
      previews['preview-lq-mp3'] ??
      previews['preview-hq-ogg'] ??
      previews['preview-lq-ogg']

    let parsed: URL
    try {
      parsed = new URL(url ?? '')
    } catch {
      continue
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'cdn.freesound.org') continue

    const pageUrl = apiPageUrl(sound)
    if (!pageUrl) continue

    results.push({
      id: `fs-${sound.id}`,
      title: sound.name,
      author: sound.username,
      license: 'Creative Commons 0',
      pageUrl,
      duration: typeof sound.duration === 'number' ? sound.duration : 0,
      url: parsed.href,
      source: 'freesound',
      gain: 0.95,
    })
  }

  return results
}
