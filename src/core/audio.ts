/**
 * Procedural ambient sound. Nothing is downloaded: a small Web Audio graph is built the
 * first time sound is switched on. Browsers refuse to play before a user gesture, so the
 * soundscape starts on the visitor's first interaction and can be muted with M.
 *
 * Layers
 *  - drone: three detuned voices through a low-pass whose cutoff follows the 4D rotation speed
 *  - wind: filtered noise that swells while the lattice is turning
 *  - sparkles: sparse pentatonic bells sent through a generated reverb
 *  - sub: a slow 36 Hz heartbeat under everything
 */

const STORAGE_KEY = 'hyperlattice-audio'

class HyperAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private reverb: ConvolverNode | null = null
  private droneFilter: BiquadFilterNode | null = null
  private windGain: GainNode | null = null
  private windFilter: BiquadFilterNode | null = null
  private sparkleTimer = 0
  private enabled = false

  get isEnabled() {
    return this.enabled
  }

  /** The visitor's remembered preference: true unless they muted on a previous visit. */
  static preferred(): boolean {
    try {
      return sessionStorage.getItem(STORAGE_KEY) !== 'off'
    } catch {
      return true
    }
  }

  private static remember(on: boolean) {
    try {
      if (on) sessionStorage.removeItem(STORAGE_KEY)
      else sessionStorage.setItem(STORAGE_KEY, 'off')
    } catch {
      /* private mode */
    }
  }

  /** true once the browser has actually let the context run */
  get isRunning() {
    return !!this.ctx && this.ctx.state === 'running'
  }

  private retryArmed = false

  /**
   * Browsers only let a context start inside a "user activation". Pointer-down from a
   * mouse qualifies; touch and some trackpads only qualify on pointer-up / click / key.
   * So after the first attempt we keep retrying on every later gesture until it runs.
   */
  private armRetry() {
    if (this.retryArmed) return
    this.retryArmed = true
    const retry = () => {
      if (!this.enabled || !this.ctx) return
      if (this.ctx.state !== 'running') {
        void this.ctx.resume().then(() => this.fadeIn())
      }
      if (this.ctx.state === 'running') disarm()
    }
    const events: (keyof WindowEventMap)[] = ['pointerup', 'click', 'keydown', 'touchend']
    const disarm = () => {
      for (const ev of events) window.removeEventListener(ev, retry)
      this.retryArmed = false
    }
    for (const ev of events) window.addEventListener(ev, retry)
  }

  private fadeIn() {
    if (!this.ctx || !this.master || !this.enabled) return
    this.master.gain.cancelScheduledValues(this.ctx.currentTime)
    this.master.gain.setValueAtTime(this.master.gain.value, this.ctx.currentTime)
    this.master.gain.linearRampToValueAtTime(0.9, this.ctx.currentTime + 2.5)
    this.scheduleSparkles()
  }

  private ensure() {
    if (this.ctx) return
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()

    const master = ctx.createGain()
    master.gain.value = 0
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -18
    limiter.knee.value = 12
    limiter.ratio.value = 6
    limiter.attack.value = 0.01
    limiter.release.value = 0.3
    master.connect(limiter)
    limiter.connect(ctx.destination)

    // ---- reverb: a synthetic impulse response (stereo, 3.2 s exponential tail)
    const reverb = ctx.createConvolver()
    reverb.buffer = this.impulse(ctx, 3.2, 2.6)
    const reverbSend = ctx.createGain()
    reverbSend.gain.value = 0.55
    reverb.connect(reverbSend)
    reverbSend.connect(master)

    // ---- drone
    const droneFilter = ctx.createBiquadFilter()
    droneFilter.type = 'lowpass'
    droneFilter.frequency.value = 320
    droneFilter.Q.value = 1.6
    const droneGain = ctx.createGain()
    droneGain.gain.value = 0.32
    droneFilter.connect(droneGain)
    droneGain.connect(master)
    droneGain.connect(reverb)

    const voices: [number, OscillatorType, number, number][] = [
      [55, 'sawtooth', 0.11, 0],
      [55.3, 'sawtooth', 0.07, 0],
      [110.2, 'triangle', 0.07, 4],
      [164.8, 'sine', 0.05, -3],
      [220.4, 'sine', 0.025, 7],
    ]
    for (const [freq, type, gain, detune] of voices) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = freq
      osc.detune.value = detune
      const g = ctx.createGain()
      g.gain.value = gain
      osc.connect(g)
      g.connect(droneFilter)
      osc.start()
      // very slow, independent vibrato per voice so the chord never sits still
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.05 + Math.random() * 0.09
      const lfoGain = ctx.createGain()
      lfoGain.gain.value = freq * 0.005
      lfo.connect(lfoGain)
      lfoGain.connect(osc.frequency)
      lfo.start()
    }

    // ---- sub heartbeat
    const sub = ctx.createOscillator()
    sub.type = 'sine'
    sub.frequency.value = 36
    const subGain = ctx.createGain()
    subGain.gain.value = 0.0
    sub.connect(subGain)
    subGain.connect(master)
    sub.start()
    const beat = ctx.createOscillator()
    beat.type = 'sine'
    beat.frequency.value = 0.11
    const beatDepth = ctx.createGain()
    beatDepth.gain.value = 0.09
    beat.connect(beatDepth)
    beatDepth.connect(subGain.gain)
    beat.start()

    // ---- wind: noise → band-pass with wandering centre
    const noise = ctx.createBufferSource()
    noise.buffer = this.noise(ctx, 4)
    noise.loop = true
    const windFilter = ctx.createBiquadFilter()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 600
    windFilter.Q.value = 0.8
    const windGain = ctx.createGain()
    windGain.gain.value = 0.02
    noise.connect(windFilter)
    windFilter.connect(windGain)
    windGain.connect(master)
    windGain.connect(reverb)
    noise.start()
    const windLfo = ctx.createOscillator()
    windLfo.frequency.value = 0.07
    const windLfoGain = ctx.createGain()
    windLfoGain.gain.value = 260
    windLfo.connect(windLfoGain)
    windLfoGain.connect(windFilter.frequency)
    windLfo.start()

    this.ctx = ctx
    this.master = master
    this.reverb = reverb
    this.droneFilter = droneFilter
    this.windGain = windGain
    this.windFilter = windFilter
  }

  private impulse(ctx: AudioContext, seconds: number, decay: number) {
    const rate = ctx.sampleRate
    const length = Math.floor(rate * seconds)
    const buffer = ctx.createBuffer(2, length, rate)
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch)
      for (let i = 0; i < length; i++) {
        const t = i / length
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (ch === 0 ? 1 : 0.9)
      }
    }
    return buffer
  }

  private noise(ctx: AudioContext, seconds: number) {
    const length = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    // pink-ish noise via a cheap running filter
    let b0 = 0
    let b1 = 0
    let b2 = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99765 * b0 + white * 0.099046
      b1 = 0.963 * b1 + white * 0.2965164
      b2 = 0.57 * b2 + white * 1.0526913
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2
    }
    return buffer
  }

  /** A sparse bell on a pentatonic scale, through the reverb. */
  private sparkle() {
    if (!this.enabled || !this.ctx || !this.reverb || !this.master) return
    const ctx = this.ctx
    const scale = [0, 3, 5, 7, 10, 12, 15, 17]
    const base = 440 * Math.pow(2, (scale[Math.floor(Math.random() * scale.length)] - 12 + (Math.random() < 0.3 ? 12 : 0)) / 12)
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = base
    const partial = ctx.createOscillator()
    partial.type = 'sine'
    partial.frequency.value = base * 2.76
    const g = ctx.createGain()
    const pg = ctx.createGain()
    const now = ctx.currentTime
    const peak = 0.05 + Math.random() * 0.04
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(peak, now + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2 + Math.random())
    pg.gain.setValueAtTime(peak * 0.25, now)
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)
    osc.connect(g)
    partial.connect(pg)
    g.connect(this.reverb)
    pg.connect(this.reverb)
    g.connect(this.master)
    osc.start(now)
    partial.start(now)
    osc.stop(now + 3.5)
    partial.stop(now + 0.6)
  }

  private scheduleSparkles() {
    window.clearTimeout(this.sparkleTimer)
    if (!this.enabled) return
    this.sparkleTimer = window.setTimeout(() => {
      this.sparkle()
      this.scheduleSparkles()
    }, 1800 + Math.random() * 4200)
  }

  async setEnabled(v: boolean, remember = true) {
    this.enabled = v
    if (remember) HyperAudio.remember(v)
    if (v) {
      this.ensure()
      if (!this.ctx || !this.master) return
      if (this.ctx.state !== 'running') {
        this.armRetry()
        try {
          // resolves only once the browser grants activation; may stay pending until the next gesture
          await this.ctx.resume()
        } catch {
          return
        }
      }
      if (!this.enabled) return
      this.fadeIn()
    } else if (this.ctx && this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime)
      this.master.gain.setValueAtTime(this.master.gain.value, this.ctx.currentTime)
      this.master.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6)
      window.clearTimeout(this.sparkleTimer)
    }
  }

  /** speed: smoothed 4D rotation speed, mass: hyper-mass 0..1, dreaming: idle state */
  update(speed: number, mass: number, dreaming = false) {
    if (!this.enabled || !this.ctx || !this.droneFilter || !this.windGain || !this.windFilter) return
    const t = this.ctx.currentTime
    const motion = Math.min(1, speed * 2.2)
    this.droneFilter.frequency.setTargetAtTime(220 + motion * 1500 + mass * 420 + (dreaming ? -80 : 0), t, 0.15)
    this.windGain.gain.setTargetAtTime(0.015 + motion * 0.16, t, 0.12)
    this.windFilter.frequency.setTargetAtTime(500 + motion * 1400, t, 0.2)
  }

  /** short, pitched blip when a satellite is activated */
  blip(pitch: number) {
    if (!this.enabled || !this.ctx || !this.master || !this.reverb) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(pitch, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(pitch * 2.0, ctx.currentTime + 0.35)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7)
    osc.connect(g)
    g.connect(this.master)
    g.connect(this.reverb)
    osc.start()
    osc.stop(ctx.currentTime + 0.8)
  }

  /** low thump for the gravity pulse */
  pulse() {
    if (!this.enabled || !this.ctx || !this.master) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(90, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(28, ctx.currentTime + 0.8)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2)
    osc.connect(g)
    g.connect(this.master)
    osc.start()
    osc.stop(ctx.currentTime + 1.3)
  }
}

export const hyperAudio = new HyperAudio()
export const audioPreferred = () => HyperAudio.preferred()
