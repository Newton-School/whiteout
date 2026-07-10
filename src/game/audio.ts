/**
 * All sound is synthesized — wind is filtered noise driven by altitude and
 * storm intensity, footsteps are shaped noise bursts, the radio crackles.
 * No audio files anywhere.
 */
export class GameAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private windGain: GainNode | null = null
  private windGain2: GainNode | null = null
  private windFilter: BiquadFilterNode | null = null
  private stepDist = 0
  muted = false

  /** Must be called from a user gesture. Safe to call repeatedly. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const ctx = new AudioContext()
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0.8
    this.master.connect(ctx.destination)

    const noise = this.noiseSource()
    this.windFilter = ctx.createBiquadFilter()
    this.windFilter.type = 'bandpass'
    this.windFilter.frequency.value = 420
    this.windFilter.Q.value = 0.9
    this.windGain = ctx.createGain()
    this.windGain.gain.value = 0.0
    noise.connect(this.windFilter).connect(this.windGain).connect(this.master)

    const noise2 = this.noiseSource()
    const f2 = ctx.createBiquadFilter()
    f2.type = 'bandpass'
    f2.frequency.value = 950
    f2.Q.value = 1.4
    this.windGain2 = ctx.createGain()
    this.windGain2.gain.value = 0.0
    noise2.connect(f2).connect(this.windGain2).connect(this.master)
  }

  private noiseSource(): AudioBufferSourceNode {
    const ctx = this.ctx!
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.start()
    return src
  }

  toggleMute(): boolean {
    this.muted = !this.muted
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.8
    return this.muted
  }

  /** Called every frame from the world loop. */
  update(dt: number, opts: { altNorm: number; storm: number; speed: number; whiteout: boolean }) {
    if (!this.ctx || !this.windGain || !this.windGain2 || !this.windFilter) return
    const t = this.ctx.currentTime
    const gust = 0.85 + 0.15 * Math.sin(t * 0.7) * Math.sin(t * 0.13 + 2)
    const base =
      (0.02 + opts.storm * 0.16 + opts.altNorm * 0.10 + (opts.whiteout ? 0.10 : 0)) * gust
    this.windGain.gain.setTargetAtTime(base, t, 0.4)
    this.windGain2.gain.setTargetAtTime(base * 0.45, t, 0.6)
    this.windFilter.frequency.setTargetAtTime(380 + opts.storm * 320 + opts.altNorm * 200, t, 0.8)

    // footsteps by distance travelled
    this.stepDist += opts.speed * dt
    const stride = 2.1
    if (this.stepDist > stride && opts.speed > 0.5) {
      this.stepDist = 0
      this.step(Math.min(1, opts.speed / 10))
    }
  }

  private burst(freq: number, dur: number, gain: number, type: BiquadFilterType = 'bandpass') {
    if (!this.ctx || !this.master) return
    const ctx = this.ctx
    const len = Math.floor(ctx.sampleRate * dur)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const src = ctx.createBufferSource()
    src.buffer = buf
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = ctx.createGain()
    g.gain.value = gain
    src.connect(f).connect(g).connect(this.master)
    src.start()
  }

  private step(intensity: number) {
    this.burst(180 + Math.random() * 90, 0.07, 0.10 * intensity, 'lowpass')
  }

  radioCrackle() {
    this.burst(2400, 0.05, 0.07, 'highpass')
    setTimeout(() => this.burst(1800, 0.03, 0.05, 'highpass'), 70)
  }

  flareFizz() {
    this.burst(3200, 0.5, 0.06, 'highpass')
  }

  uiBlip() {
    if (!this.ctx || !this.master) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = 660
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.05, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
    osc.connect(g).connect(this.master)
    osc.start()
    osc.stop(ctx.currentTime + 0.13)
  }
}

export const audio = new GameAudio()
