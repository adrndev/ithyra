// Procedural ambience (Web Audio, no asset files yet): rain, wind, thunder, day birds, night
// crickets and a dungeon drone, crossfaded by weather and time of day.
// shortcut: synthesized layers stand in for recorded ambience + music; switch to Howler sprites
// with crossfades once audio assets exist (TECH_DESIGN: Howler.js).

export interface AmbienceState {
  rain: number
  wind: number
  /** 0..1 how night it is; 0 by day. */
  night: number
  /** Birds sing on clear days. */
  birds: number
  indoors: boolean
}

export class Ambience {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private rain!: GainNode
  private wind!: GainNode
  private windFilter!: BiquadFilterNode
  private crickets!: GainNode
  private drone!: GainNode
  private noise!: AudioBuffer
  private nextChirp = 0
  private state: AmbienceState = { rain: 0, wind: 0, night: 0, birds: 0, indoors: false }
  muted = false

  /** Browsers only allow audio after a user gesture: call from the first key/click. */
  start() {
    if (this.ctx) return
    const ctx = (this.ctx = new AudioContext())
    this.master = ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.8
    this.master.connect(ctx.destination)
    const len = ctx.sampleRate * 2
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1

    const loop = () => {
      const s = ctx.createBufferSource()
      s.buffer = this.noise
      s.loop = true
      s.start()
      return s
    }
    const chain = (...nodes: AudioNode[]) => {
      for (let i = 0; i < nodes.length - 1; i++) nodes[i]!.connect(nodes[i + 1]!)
      return nodes[nodes.length - 1] as GainNode
    }
    const filter = (type: BiquadFilterType, f: number, q = 0.7) => {
      const n = ctx.createBiquadFilter()
      n.type = type
      n.frequency.value = f
      n.Q.value = q
      return n
    }
    const gain = () => {
      const g = ctx.createGain()
      g.gain.value = 0
      return g
    }

    // Rain: bright hiss.
    this.rain = chain(loop(), filter('highpass', 900), filter('lowpass', 7000), gain())
    this.rain.connect(this.master)
    // Wind: low rumble whose cutoff wanders.
    this.windFilter = filter('lowpass', 380, 1.5)
    this.wind = chain(loop(), this.windFilter, gain())
    this.wind.connect(this.master)
    // Crickets: a high tone chopped into chirps by a fast LFO, gated by a slow one.
    const tone = ctx.createOscillator()
    tone.frequency.value = 4300
    const chirp = ctx.createGain()
    chirp.gain.value = 0
    const fast = ctx.createOscillator()
    fast.type = 'square'
    fast.frequency.value = 28
    const fastAmt = ctx.createGain()
    fastAmt.gain.value = 0.5
    fast.connect(fastAmt).connect(chirp.gain)
    this.crickets = gain()
    tone.connect(chirp).connect(this.crickets).connect(this.master)
    tone.start()
    fast.start()
    // Dungeon drone: two detuned low sines.
    this.drone = gain()
    for (const f of [55, 82.6]) {
      const o = ctx.createOscillator()
      o.frequency.value = f
      o.detune.value = Math.random() * 8
      o.connect(this.drone)
      o.start()
    }
    this.drone.connect(this.master)
  }

  toggleMute() {
    this.muted = !this.muted
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.1)
  }

  /** Crossfade layers toward the current world state (call every frame). */
  update(s: AmbienceState) {
    this.state = s
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    const out = s.indoors ? 0 : 1
    this.rain.gain.setTargetAtTime(0.22 * s.rain * out, t, 0.8)
    this.wind.gain.setTargetAtTime((0.05 + 0.25 * s.wind) * out, t, 1)
    this.windFilter.frequency.setTargetAtTime(
      260 + 260 * Math.sin(t * 0.37) ** 2 + 400 * s.wind,
      t,
      0.5,
    )
    this.crickets.gain.setTargetAtTime(0.012 * s.night * (1 - s.rain) * out, t, 1.5)
    this.drone.gain.setTargetAtTime(s.indoors ? 0.05 : 0, t, 1.5)
    if (s.birds > 0.1 && !s.indoors && t > this.nextChirp) {
      this.nextChirp = t + 0.8 + Math.random() * 3
      this.bird(s.birds)
    }
  }

  /** A short two-note warble with a pitch sweep. */
  private bird(level: number) {
    const ctx = this.ctx!
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const f = 2200 + Math.random() * 1600
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.07)
    o.frequency.exponentialRampToValueAtTime(f * 0.9, t + 0.16)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.025 * level, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + 0.22)
  }

  /** Thunder after `delay` s: a low filtered noise burst with a long, rolling decay. */
  thunder(delay: number) {
    const ctx = this.ctx
    if (!ctx || this.state.indoors) return
    const t = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(900, t)
    lp.frequency.exponentialRampToValueAtTime(120, t + 2.5)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.7, t + 0.05)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5)
    src.connect(lp).connect(g).connect(this.master)
    src.start(t)
    src.stop(t + 3.6)
  }

  /** A cave drip: a short sine "plink" sweeping up (water) or a dull tick (stone); `level` 0..1. */
  drip(level: number, water: boolean) {
    const ctx = this.ctx
    if (!ctx || level < 0.02) return
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const f = water ? 900 + Math.random() * 700 : 1800 + Math.random() * 900
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(f * (water ? 2.2 : 0.7), t + (water ? 0.06 : 0.03))
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.05 * level, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + (water ? 0.18 : 0.06))
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + 0.2)
  }
}
