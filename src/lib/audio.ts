import type { NatureSound, NoiseColor, SoundTrack } from './soundLibrary'

export type { NatureSound, NoiseColor } from './soundLibrary'

export interface SampleStatus {
  loading: boolean
  error: string | null
}

export interface AudioEnergy {
  level: number
  bass: number
  mid: number
  treble: number
}

const EMPTY_ENERGY: AudioEnergy = { level: 0, bass: 0, mid: 0, treble: 0 }

interface NoiseState {
  source: AudioBufferSourceNode
  gain: GainNode
  key: string
}

export interface NatureLayer {
  sound: NatureSound
  track: SoundTrack
  volume: number
}

interface NatureState {
  key: string
  stops: Array<() => void>
  group: GainNode
  layers: Map<NatureSound, GainNode>
  volumes: Map<NatureSound, number>
}

interface BinauralState {
  l: OscillatorNode
  r: OscillatorNode
  gain: GainNode
}

interface IsoState {
  osc: OscillatorNode
  lfo: OscillatorNode
  pulse: GainNode
  gain: GainNode
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

const natureLevel = (track: SoundTrack, volume: number) =>
  track.gain * clamp01(volume) * 0.85

function bandLevel(
  data: Uint8Array,
  sampleRate: number,
  fftSize: number,
  fromHz: number,
  toHz: number,
): number {
  const binHz = sampleRate / fftSize
  const start = Math.max(0, Math.floor(fromHz / binHz))
  const end = Math.min(data.length, Math.max(start + 1, Math.ceil(toHz / binHz)))
  let sum = 0
  for (let i = start; i < end; i += 1) sum += data[i]
  return sum / ((end - start) * 255)
}

/**
 * Blend the tail of a recording into its head so a buffer can loop without a
 * click. This also hides the small encoder padding in MP3 previews.
 */
function makeSeamless(ctx: AudioContext, buffer: AudioBuffer, fadeSeconds = 1.4): AudioBuffer {
  const fade = Math.min(
    Math.floor(buffer.sampleRate * fadeSeconds),
    Math.floor(buffer.length / 4),
  )
  if (fade < 64) return buffer

  const length = buffer.length - fade
  const out = ctx.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate)

  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const source = buffer.getChannelData(channel)
    const target = out.getChannelData(channel)
    target.set(source.subarray(0, length))
    for (let i = 0; i < fade; i += 1) {
      const t = i / fade
      // Equal-power weights keep uncorrelated ambience from dipping at the seam.
      target[i] = source[i] * Math.sqrt(t) + source[length + i] * Math.sqrt(1 - t)
    }
  }

  return out
}

class SoundEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private masterVolume = 0.7
  private noise: NoiseState | null = null
  private noiseVolume = 0.5
  private noiseRequest = 0
  private nature: NatureState | null = null
  private natureRequest = 0
  private binaural: BinauralState | null = null
  private iso: IsoState | null = null
  private analyser: AnalyserNode | null = null
  private spectrum: Uint8Array<ArrayBuffer> | null = null
  private buffers = new Map<string, AudioBuffer>()
  private pendingBuffers = new Map<string, Promise<AudioBuffer>>()
  private oneShots = new Map<string, AudioBuffer>()
  private oneShotPending = new Map<string, Promise<AudioBuffer>>()
  private completionState: { source: AudioBufferSourceNode; gain: GainNode } | null = null
  private loadPending = 0
  private statusState: SampleStatus = { loading: false, error: null }
  private statusListeners = new Set<(status: SampleStatus) => void>()

  private ensure(): AudioContext {
    if (!this.ctx) {
      const ctx = new AudioContext({ latencyHint: 'playback' })
      const master = ctx.createGain()
      master.gain.value = this.masterVolume
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -20
      compressor.knee.value = 24
      compressor.ratio.value = 6
      compressor.attack.value = 0.004
      compressor.release.value = 0.24
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.8
      master.connect(compressor)
      compressor.connect(analyser)
      analyser.connect(ctx.destination)
      this.ctx = ctx
      this.master = master
      this.analyser = analyser
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  subscribeStatus(listener: (status: SampleStatus) => void): () => void {
    this.statusListeners.add(listener)
    listener(this.statusState)
    return () => {
      this.statusListeners.delete(listener)
    }
  }

  /**
   * Read the current frequency balance of the master bus for visualizers.
   * Returns zeros until the first audio source creates the context.
   */
  readEnergy(target: AudioEnergy): AudioEnergy {
    const analyser = this.analyser
    const ctx = this.ctx
    if (!analyser || !ctx) {
      Object.assign(target, EMPTY_ENERGY)
      return target
    }

    if (!this.spectrum || this.spectrum.length !== analyser.frequencyBinCount) {
      this.spectrum = new Uint8Array(analyser.frequencyBinCount)
    }
    analyser.getByteFrequencyData(this.spectrum)
    const data = this.spectrum
    const rate = ctx.sampleRate

    target.bass = bandLevel(data, rate, analyser.fftSize, 30, 300)
    target.mid = bandLevel(data, rate, analyser.fftSize, 300, 2500)
    target.treble = bandLevel(data, rate, analyser.fftSize, 2500, 12000)
    // The loudest band drives the overall response, so a quiet pure tone
    // still moves the mesh as much as broadband noise.
    target.level = Math.max(target.bass, target.mid, target.treble)
    return target
  }

  private updateStatus(patch: Partial<SampleStatus>) {
    this.statusState = { ...this.statusState, ...patch }
    for (const listener of this.statusListeners) listener(this.statusState)
  }

  private beginLoad() {
    this.loadPending += 1
    this.updateStatus({ loading: true, error: null })
  }

  private endLoad() {
    this.loadPending = Math.max(0, this.loadPending - 1)
    this.updateStatus({ loading: this.loadPending > 0 })
  }

  private failLoad(message: string) {
    this.updateStatus({ error: message })
  }

  setMaster(value: number) {
    this.masterVolume = clamp01(value)
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05)
    }
  }

  private getBuffer(track: SoundTrack): Promise<AudioBuffer> {
    const cached = this.buffers.get(track.url)
    if (cached) return Promise.resolve(cached)

    const inFlight = this.pendingBuffers.get(track.url)
    if (inFlight) return inFlight

    const task = this.loadBuffer(track).finally(() => {
      this.pendingBuffers.delete(track.url)
    })
    this.pendingBuffers.set(track.url, task)
    return task
  }

  private async loadBuffer(track: SoundTrack): Promise<AudioBuffer> {
    const ctx = this.ensure()
    this.beginLoad()
    try {
      const response = await fetch(track.url, { cache: 'force-cache' })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const bytes = await response.arrayBuffer()
      const decoded = await ctx.decodeAudioData(bytes)
      const loop = makeSeamless(ctx, decoded)
      this.buffers.set(track.url, loop)
      return loop
    } catch (error) {
      this.failLoad(`Could not load “${track.title}”. Check your connection.`)
      throw error
    } finally {
      this.endLoad()
    }
  }

  /**
   * Decode a one-shot without surfacing it in the sample loading status. The
   * completion sound is an alert, not part of the sound room, so a slow load
   * should never make the mixer look busy.
   */
  private loadOneShot(track: SoundTrack): Promise<AudioBuffer> {
    const cached = this.oneShots.get(track.url)
    if (cached) return Promise.resolve(cached)

    const pending = this.oneShotPending.get(track.url)
    if (pending) return pending

    const ctx = this.ensure()
    const task = (async () => {
      const response = await fetch(track.url, { cache: 'force-cache' })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const bytes = await response.arrayBuffer()
      const decoded = await ctx.decodeAudioData(bytes)
      this.oneShots.set(track.url, decoded)
      return decoded
    })().finally(() => {
      this.oneShotPending.delete(track.url)
    })

    this.oneShotPending.set(track.url, task)
    return task
  }

  preloadCompletion(track: SoundTrack) {
    const ctx = this.ensure()
    if (ctx.state === 'suspended') void ctx.resume()
    void this.loadOneShot(track).catch(() => {
      // completion() falls back to the chime if the file cannot be loaded
    })
  }

  stopCompletion() {
    const current = this.completionState
    this.completionState = null
    const ctx = this.ctx
    if (!current || !ctx) return

    const now = ctx.currentTime
    current.gain.gain.cancelScheduledValues(now)
    current.gain.gain.setTargetAtTime(0, now, 0.08)
    window.setTimeout(() => {
      try {
        current.source.stop()
      } catch {
        // already stopped
      }
      try {
        current.gain.disconnect()
      } catch {
        // already disconnected
      }
    }, 400)
  }

  completion(track: SoundTrack) {
    this.stopCompletion()
    const ctx = this.ctx ?? this.ensure()
    const master = this.master
    if (!master) {
      this.chime()
      return
    }
    if (ctx.state === 'suspended') void ctx.resume()

    void this.loadOneShot(track)
      .then((buffer) => {
        const live = this.ctx
        const out = this.master
        if (!live || !out) {
          this.chime()
          return
        }

        const source = live.createBufferSource()
        source.buffer = buffer

        const gain = live.createGain()
        const at = live.currentTime + 0.04
        gain.gain.setValueAtTime(0, at)
        gain.gain.linearRampToValueAtTime(0.92, at + 0.6)

        source.connect(gain)
        gain.connect(out)
        this.completionState = { source, gain }

        source.onended = () => {
          try {
            source.disconnect()
          } catch {
            // already disconnected
          }
          try {
            gain.disconnect()
          } catch {
            // already disconnected
          }
          if (this.completionState?.source === source) this.completionState = null
        }

        source.start(at)
      })
      .catch(() => this.chime())
  }

  setNoise(enabled: boolean, color: NoiseColor, volume: number, track: SoundTrack) {
    this.noiseVolume = clamp01(volume)
    if (!enabled) {
      this.stopNoise()
      return
    }

    const ctx = this.ensure()
    if (!this.master) return

    const key = `${color}:${track.url}`
    if (this.noise) {
      this.noise.gain.gain.setTargetAtTime(this.noiseVolume * 0.85, ctx.currentTime, 0.1)
      if (this.noise.key === key) return
      this.stopNoise()
    }

    const request = ++this.noiseRequest
    this.getBuffer(track)
      .then((buffer) => {
        const live = this.ctx
        const master = this.master
        if (!live || !master || request !== this.noiseRequest) return

        const source = live.createBufferSource()
        source.buffer = buffer
        source.loop = true

        const gain = live.createGain()
        gain.gain.value = 0
        source.connect(gain)
        gain.connect(master)
        source.start()
        gain.gain.setTargetAtTime(this.noiseVolume * 0.85, live.currentTime, 0.35)
        this.noise = { source, gain, key }
      })
      .catch(() => {
        // The status listener already carries the error.
      })
  }

  private stopNoise() {
    this.noiseRequest += 1
    const current = this.noise
    this.noise = null
    const ctx = this.ctx
    if (!current || !ctx) return

    const now = ctx.currentTime
    current.gain.gain.cancelScheduledValues(now)
    current.gain.gain.setTargetAtTime(0, now, 0.12)
    window.setTimeout(() => {
      try {
        current.source.stop()
      } catch {
        // already stopped
      }
      try {
        current.gain.disconnect()
      } catch {
        // already disconnected
      }
    }, 500)
  }

  setNature(layers: NatureLayer[]) {
    if (layers.length === 0) {
      this.clearNature()
      return
    }

    const ctx = this.ensure()
    if (!this.master) return

    const key = [...layers]
      .sort((a, b) => a.sound.localeCompare(b.sound))
      .map((layer) => `${layer.sound}:${layer.track.url}`)
      .join('|')

    const volumes = new Map<NatureSound, number>()
    for (const layer of layers) volumes.set(layer.sound, clamp01(layer.volume))

    if (this.nature?.key === key) {
      this.nature.volumes = volumes
      const now = ctx.currentTime
      for (const layer of layers) {
        const gain = this.nature.layers.get(layer.sound)
        if (!gain) continue
        gain.gain.setTargetAtTime(natureLevel(layer.track, layer.volume), now, 0.15)
      }
      return
    }

    this.clearNature()
    this.buildNature(layers, key, volumes)
  }

  private clearNature() {
    this.natureRequest += 1
    const current = this.nature
    this.nature = null
    const ctx = this.ctx
    if (!current || !ctx) return

    const now = ctx.currentTime
    current.group.gain.cancelScheduledValues(now)
    current.group.gain.setTargetAtTime(0, now, 0.15)
    window.setTimeout(() => {
      for (const stop of current.stops) {
        try {
          stop()
        } catch {
          // already stopped
        }
      }
      try {
        current.group.disconnect()
      } catch {
        // already disconnected
      }
    }, 500)
  }

  private buildNature(
    layers: NatureLayer[],
    key: string,
    volumes: Map<NatureSound, number>,
  ) {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return

    const group = ctx.createGain()
    group.gain.value = 1
    group.connect(master)

    const stops: Array<() => void> = []
    const gainBySound = new Map<NatureSound, GainNode>()
    const request = this.natureRequest
    const state: NatureState = { key, stops, group, layers: gainBySound, volumes }
    this.nature = state

    for (const layer of layers) {
      this.getBuffer(layer.track)
        .then((buffer) => {
          const live = this.ctx
          if (!live || request !== this.natureRequest) return

          const source = live.createBufferSource()
          source.buffer = buffer
          source.loop = true

          const gain = live.createGain()
          gain.gain.value = 0
          source.connect(gain)
          gain.connect(group)
          source.start()
          gain.gain.setTargetAtTime(
            natureLevel(layer.track, state.volumes.get(layer.sound) ?? layer.volume),
            live.currentTime,
            0.4,
          )
          gainBySound.set(layer.sound, gain)

          stops.push(() => {
            try {
              source.stop()
            } catch {
              // already stopped
            }
            try {
              gain.disconnect()
            } catch {
              // already disconnected
            }
          })
        })
        .catch(() => {
          // The status listener already carries the error.
        })
    }
  }

  setBinaural(enabled: boolean, carrier: number, beat: number, volume: number) {
    const amt = clamp01(volume)
    if (!enabled) {
      const old = this.binaural
      this.binaural = null
      if (old && this.ctx) {
        const t = this.ctx.currentTime
        old.gain.gain.setTargetAtTime(0, t, 0.08)
        window.setTimeout(() => {
          try {
            old.l.stop()
            old.r.stop()
            old.gain.disconnect()
          } catch {
            // already stopped
          }
        }, 500)
      }
      return
    }

    const ctx = this.ensure()
    if (!this.master) return

    if (!this.binaural) {
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.connect(this.master)

      const l = ctx.createOscillator()
      l.type = 'sine'
      const leftPan = ctx.createStereoPanner()
      leftPan.pan.value = -1
      l.connect(leftPan)
      leftPan.connect(gain)
      l.start()

      const r = ctx.createOscillator()
      r.type = 'sine'
      const rightPan = ctx.createStereoPanner()
      rightPan.pan.value = 1
      r.connect(rightPan)
      rightPan.connect(gain)
      r.start()

      this.binaural = { l, r, gain }
    }

    const state = this.binaural
    const now = ctx.currentTime
    const safeCarrier = Math.min(500, Math.max(80, carrier))
    const safeBeat = Math.min(40, Math.max(0.5, beat))
    const spread = safeBeat / 2
    state.l.frequency.setTargetAtTime(Math.max(20, safeCarrier - spread), now, 0.12)
    state.r.frequency.setTargetAtTime(safeCarrier + spread, now, 0.12)
    state.gain.gain.setTargetAtTime(amt * 0.14, now, 0.12)
  }

  setIsochronic(enabled: boolean, rate: number, tone: number, volume: number) {
    const amt = clamp01(volume)
    if (!enabled) {
      const old = this.iso
      this.iso = null
      if (old && this.ctx) {
        const t = this.ctx.currentTime
        old.gain.gain.setTargetAtTime(0, t, 0.08)
        window.setTimeout(() => {
          try {
            old.osc.stop()
            old.lfo.stop()
            old.gain.disconnect()
          } catch {
            // already stopped
          }
        }, 500)
      }
      return
    }

    const ctx = this.ensure()
    if (!this.master) return

    if (!this.iso) {
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.connect(this.master)

      const pulse = ctx.createGain()
      pulse.gain.value = 0.5
      pulse.connect(gain)

      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = tone
      osc.connect(pulse)
      osc.start()

      const lfo = ctx.createOscillator()
      lfo.type = 'sine'
      const depth = ctx.createGain()
      depth.gain.value = 0.5
      lfo.connect(depth)
      depth.connect(pulse.gain)
      lfo.start()

      this.iso = { osc, lfo, pulse, gain }
    }

    const state = this.iso
    const now = ctx.currentTime
    state.osc.frequency.setTargetAtTime(Math.min(800, Math.max(80, tone)), now, 0.1)
    state.lfo.frequency.setTargetAtTime(Math.min(30, Math.max(0.5, rate)), now, 0.1)
    state.gain.gain.setTargetAtTime(amt * 0.1, now, 0.12)
  }

  chime() {
    const ctx = this.ctx ?? this.ensure()
    const master = this.master
    if (!master) return
    const notes = [659.25, 987.77, 1318.51]
    const start = ctx.currentTime + 0.06
    notes.forEach((frequency, index) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = frequency
      const at = start + index * 0.24
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(0.075, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.7)
      osc.connect(gain)
      gain.connect(master)
      osc.start(at)
      osc.stop(at + 1.8)
    })
  }
}

export const audio = new SoundEngine()
