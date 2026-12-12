export type NoiseColor = 'white' | 'pink' | 'brown' | 'green'
export type NatureSound = 'rain' | 'wind' | 'ocean' | 'fire' | 'night'

interface NoiseState {
  src: AudioBufferSourceNode
  gain: GainNode
  color: NoiseColor
}

interface NatureState {
  key: string
  stops: Array<() => void>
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

function makeLoopData(color: 'white' | 'pink' | 'brown', sampleRate: number): Float32Array<ArrayBuffer> {
  const seconds = 8
  const fade = Math.floor(sampleRate * 0.5)
  const len = Math.floor(sampleRate * seconds)
  const raw = new Float32Array(len + fade)

  if (color === 'white') {
    for (let i = 0; i < raw.length; i += 1) raw[i] = Math.random() * 2 - 1
  } else if (color === 'pink') {
    let b0 = 0
    let b1 = 0
    let b2 = 0
    let b3 = 0
    let b4 = 0
    let b5 = 0
    let b6 = 0
    for (let i = 0; i < raw.length; i += 1) {
      const white = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.969 * b2 + white * 0.153852
      b3 = 0.8665 * b3 + white * 0.3104856
      b4 = 0.55 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.016898
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
      b6 = white * 0.115926
    }
  } else {
    let last = 0
    for (let i = 0; i < raw.length; i += 1) {
      const white = Math.random() * 2 - 1
      last = (last + 0.02 * white) / 1.02
      raw[i] = last * 3.5
    }
  }

  // Crossfade the generated tail into the head so the loop point is seamless.
  const out = new Float32Array(len)
  for (let i = 0; i < fade; i += 1) {
    const t = i / fade
    out[i] = raw[i] * t + raw[len + i] * (1 - t)
  }
  out.set(raw.subarray(fade, len), fade)

  let peak = 0
  for (let i = 0; i < out.length; i += 1) peak = Math.max(peak, Math.abs(out[i]))
  if (peak > 0) {
    const scale = 0.72 / peak
    for (let i = 0; i < out.length; i += 1) out[i] *= scale
  }
  return out
}

class SoundEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private masterVolume = 0.7
  private noise: NoiseState | null = null
  private noiseVolume = 0.5
  private natureGain: GainNode | null = null
  private nature: NatureState | null = null
  private natureVolume = 0.5
  private binaural: BinauralState | null = null
  private iso: IsoState | null = null
  private buffers = new Map<string, AudioBuffer>()
  private burstBuffer: AudioBuffer | null = null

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
      master.connect(compressor)
      compressor.connect(ctx.destination)
      this.ctx = ctx
      this.master = master
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  setMaster(value: number) {
    this.masterVolume = clamp01(value)
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05)
    }
  }

  private noiseBuffer(color: NoiseColor): AudioBuffer {
    const key = color === 'green' ? 'pink' : color
    const cached = this.buffers.get(key)
    if (cached) return cached
    const ctx = this.ensure()
    const data = makeLoopData(key, ctx.sampleRate)
    const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate)
    buffer.copyToChannel(data, 0)
    this.buffers.set(key, buffer)
    return buffer
  }

  setNoise(enabled: boolean, color: NoiseColor, volume: number) {
    this.noiseVolume = clamp01(volume)
    if (!enabled) {
      this.stopNoise()
      return
    }
    const ctx = this.ensure()
    if (!this.master) return

    if (this.noise) {
      this.noise.gain.gain.setTargetAtTime(
        this.noiseVolume * 0.3,
        ctx.currentTime,
        0.08,
      )
      if (this.noise.color === color) return
      this.stopNoise()
    }

    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer(color)
    src.loop = true

    const gain = ctx.createGain()
    gain.gain.value = 0

    let tail: AudioNode = src
    if (color === 'green') {
      const high = ctx.createBiquadFilter()
      high.type = 'highpass'
      high.frequency.value = 220
      const low = ctx.createBiquadFilter()
      low.type = 'lowpass'
      low.frequency.value = 1800
      low.Q.value = 0.4
      src.connect(high)
      high.connect(low)
      tail = low
    } else if (color === 'brown') {
      const high = ctx.createBiquadFilter()
      high.type = 'highpass'
      high.frequency.value = 28
      src.connect(high)
      tail = high
    }

    tail.connect(gain)
    gain.connect(this.master)
    src.start()
    gain.gain.setTargetAtTime(this.noiseVolume * 0.3, ctx.currentTime, 0.25)
    this.noise = { src, gain, color }
  }

  private stopNoise() {
    const current = this.noise
    this.noise = null
    if (!current || !this.ctx) return
    const t = this.ctx.currentTime
    current.gain.gain.cancelScheduledValues(t)
    current.gain.gain.setTargetAtTime(0, t, 0.1)
    window.setTimeout(() => {
      try {
        current.src.stop()
        current.gain.disconnect()
      } catch {
        // already stopped
      }
    }, 400)
  }

  setNature(sounds: NatureSound[], volume: number) {
    this.natureVolume = clamp01(volume)
    if (sounds.length === 0) {
      this.clearNature()
      return
    }
    this.ensure()
    if (!this.master) return

    const key = [...sounds].sort().join('|')
    if (this.nature?.key === key) {
      if (this.natureGain) {
        this.natureGain.gain.setTargetAtTime(
          this.natureVolume * 0.6,
          this.ctx!.currentTime,
          0.15,
        )
      }
      return
    }

    this.clearNature()
    this.buildNature(sounds)
  }

  private clearNature() {
    const current = this.nature
    this.nature = null
    if (!current) return
    for (const stop of current.stops) {
      try {
        stop()
      } catch {
        // node already gone
      }
    }
  }

  private buildNature(sounds: NatureSound[]) {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return

    if (!this.natureGain) {
      this.natureGain = ctx.createGain()
      this.natureGain.gain.value = 0
      this.natureGain.connect(master)
    }
    this.natureGain.gain.setTargetAtTime(this.natureVolume * 0.6, ctx.currentTime, 0.3)

    const stops: Array<() => void> = []
    const destination = this.natureGain

    const addLoop = (
      color: NoiseColor,
      gainValue: number,
      filters: Array<{ type: BiquadFilterType; frequency: number; q?: number }>,
    ) => {
      const src = ctx.createBufferSource()
      src.buffer = this.noiseBuffer(color)
      src.loop = true
      let node: AudioNode = src
      for (const f of filters) {
        const filter = ctx.createBiquadFilter()
        filter.type = f.type
        filter.frequency.value = f.frequency
        if (f.q) filter.Q.value = f.q
        node.connect(filter)
        node = filter
      }
      const gain = ctx.createGain()
      gain.gain.value = gainValue
      node.connect(gain)
      gain.connect(destination)
      src.start()
      stops.push(() => {
        src.stop()
        gain.disconnect()
      })
    }

    if (sounds.includes('rain')) {
      addLoop('pink', 0.5, [
        { type: 'highpass', frequency: 650 },
        { type: 'lowpass', frequency: 9500 },
      ])
    }
    if (sounds.includes('wind')) {
      addLoop('brown', 0.55, [
        { type: 'lowpass', frequency: 720, q: 0.7 },
        { type: 'highpass', frequency: 45 },
      ])
    }
    if (sounds.includes('ocean')) {
      addLoop('brown', 0.5, [
        { type: 'lowpass', frequency: 620 },
        { type: 'highpass', frequency: 35 },
      ])
    }
    if (sounds.includes('fire')) {
      addLoop('brown', 0.28, [
        { type: 'lowpass', frequency: 1400 },
        { type: 'highpass', frequency: 60 },
      ])
    }
    if (sounds.includes('night')) {
      addLoop('pink', 0.16, [
        { type: 'lowpass', frequency: 900 },
        { type: 'highpass', frequency: 120 },
      ])
    }

    if (sounds.includes('ocean') || sounds.includes('wind')) {
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.07
      const depth = ctx.createGain()
      depth.gain.value = 0.22
      lfo.connect(depth)
      const swell = ctx.createGain()
      swell.gain.value = 0.82
      depth.connect(swell.gain)
      swell.connect(destination)
      // A slow sub layer that gives the sea/wind some breathing room.
      const sub = ctx.createBufferSource()
      sub.buffer = this.noiseBuffer('brown')
      sub.loop = true
      const subFilter = ctx.createBiquadFilter()
      subFilter.type = 'lowpass'
      subFilter.frequency.value = 260
      const subGain = ctx.createGain()
      subGain.gain.value = 0.16
      sub.connect(subFilter)
      subFilter.connect(subGain)
      subGain.connect(swell)
      lfo.start()
      sub.start()
      stops.push(() => {
        lfo.stop()
        sub.stop()
        depth.disconnect()
        subGain.disconnect()
        swell.disconnect()
      })
    }

    const burst = (freq: number, q: number, duration: number, level: number) => {
      const live = this.ctx
      const dest = this.natureGain
      if (!live || !dest) return
      if (!this.burstBuffer) {
        const data = new Float32Array(Math.floor(live.sampleRate * 1.5))
        for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
        this.burstBuffer = live.createBuffer(1, data.length, live.sampleRate)
        this.burstBuffer.copyToChannel(data, 0)
      }
      const src = live.createBufferSource()
      src.buffer = this.burstBuffer
      const filter = live.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = freq
      filter.Q.value = q
      const gain = live.createGain()
      const now = live.currentTime
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(level, now + 0.004)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
      src.connect(filter)
      filter.connect(gain)
      gain.connect(dest)
      src.start(now, Math.random() * 0.8)
      src.stop(now + duration + 0.05)
    }

    const wantsRain = sounds.includes('rain')
    const wantsFire = sounds.includes('fire')
    const wantsNight = sounds.includes('night')

    if (wantsRain || wantsFire || wantsNight) {
      const timer = window.setInterval(() => {
        if (wantsRain && Math.random() < 0.55) {
          burst(900 + Math.random() * 4200, 2.2, 0.03 + Math.random() * 0.09, 0.018 + Math.random() * 0.03)
        }
        if (wantsFire && Math.random() < 0.4) {
          burst(350 + Math.random() * 1800, 1.2, 0.015 + Math.random() * 0.05, 0.02 + Math.random() * 0.035)
        }
        if (wantsNight && Math.random() < 0.22) {
          for (let pulse = 0; pulse < 3; pulse += 1) {
            const osc = ctx.createOscillator()
            const g = ctx.createGain()
            const t = ctx.currentTime + pulse * 0.055
            osc.type = 'sine'
            osc.frequency.value = 3800 + Math.random() * 500
            g.gain.setValueAtTime(0, t)
            g.gain.linearRampToValueAtTime(0.006, t + 0.008)
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045)
            osc.connect(g)
            g.connect(destination)
            osc.start(t)
            osc.stop(t + 0.06)
          }
        }
      }, 220)
      stops.push(() => window.clearInterval(timer))
    }

    this.nature = { key: [...sounds].sort().join('|'), stops }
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
