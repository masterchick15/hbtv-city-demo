import { clamp, seeded } from '../city/plan'

export const radioStations = ['Radio Off', 'Vice Synth FM', 'Marina Lounge', 'Nightdrive Bass'] as const
export type RadioStation = typeof radioStations[number]

// Procedural soundscape: coastal city ambience, Metro rush, sport V8 engine, tire drift, horn & in-car GTA Radio.
export class Soundscape {
  private context?: AudioContext
  private master?: GainNode
  private rush?: BiquadFilterNode
  private engOsc1?: OscillatorNode
  private engOsc2?: OscillatorNode
  private engFilter?: BiquadFilterNode
  private engGain?: GainNode
  private skidGain?: GainNode
  private radioTimer?: number
  private stepIdx = 0
  private active = false
  stationIdx = 1 // Default to Vice Synth FM when audio is active in car
  private inCar = false

  toggle(enable: boolean) {
    if (!this.context && enable) {
      this.context = new AudioContext()
      const ctx = this.context
      this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(ctx.destination)

      const length = ctx.sampleRate * 7
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
      const data = buffer.getChannelData(0), random = seeded(758)
      for (let i = 0; i < length; i++) data[i] = (random() - .5) * (.6 + .15 * Math.sin(i * Math.PI * 4 / length))

      const wind = ctx.createBufferSource()
      wind.buffer = buffer; wind.loop = true
      this.rush = ctx.createBiquadFilter(); this.rush.type = 'lowpass'; this.rush.frequency.value = 648
      wind.connect(this.rush); this.rush.connect(this.master); wind.start()

      this.engOsc1 = ctx.createOscillator(); this.engOsc1.type = 'sawtooth'; this.engOsc1.frequency.value = 55
      this.engOsc2 = ctx.createOscillator(); this.engOsc2.type = 'triangle'; this.engOsc2.frequency.value = 110
      this.engFilter = ctx.createBiquadFilter(); this.engFilter.type = 'lowpass'; this.engFilter.frequency.value = 240
      this.engGain = ctx.createGain(); this.engGain.gain.value = 0
      this.engOsc1.connect(this.engFilter); this.engOsc2.connect(this.engFilter)
      this.engFilter.connect(this.engGain); this.engGain.connect(this.master)
      this.engOsc1.start(); this.engOsc2.start()

      const skidSrc = ctx.createBufferSource()
      skidSrc.buffer = buffer; skidSrc.loop = true
      const skidBand = ctx.createBiquadFilter(); skidBand.type = 'bandpass'; skidBand.frequency.value = 1480; skidBand.Q.value = 5.5
      this.skidGain = ctx.createGain(); this.skidGain.gain.value = 0
      skidSrc.connect(skidBand); skidBand.connect(this.skidGain); this.skidGain.connect(this.master)
      skidSrc.start()

      this.startRadioClock()
    }
    if (this.context && this.master) {
      const ctx = this.context
      if (enable) void ctx.resume()
      this.master.gain.setTargetAtTime(enable ? .52 : 0, ctx.currentTime, .13)
      this.active = enable
      if (enable) this.cue()
    }
  }

  get isEnabled() { return this.active }
  get stationName(): RadioStation { return radioStations[this.stationIdx] }

  cycleRadio(): RadioStation {
    this.stationIdx = (this.stationIdx + 1) % radioStations.length
    this.stepIdx = 0
    return radioStations[this.stationIdx]
  }

  private startRadioClock() {
    if (this.radioTimer !== undefined) return
    this.radioTimer = window.setInterval(() => {
      if (!this.active || !this.inCar || this.stationIdx === 0 || !this.context || !this.master) return
      const ctx = this.context
      if (ctx.state !== 'running') return
      const now = ctx.currentTime
      const s = this.stepIdx++

      if (this.stationIdx === 1) {
        // Vice Synth FM: Lush 80s/Miami synthwave arpeggio + warm analog bass
        const bassNotes = [65.41, 65.41, 58.27, 58.27, 49.0, 49.0, 58.27, 61.74]
        const arpNotes = [261.63, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 329.63]
        this.synthNote(arpNotes[s % 8], now, .16, .032, 'sawtooth', 1450)
        if (s % 2 === 0) this.synthNote(bassNotes[Math.floor(s / 4) % 8], now, .28, .055, 'sawtooth', 320)
      } else if (this.stationIdx === 2) {
        // Marina Lounge: Smooth Rhodes electric-piano coastal 9th chords
        if (s % 4 === 0) {
          const chords = [
            [220, 261.63, 329.63, 392.0],
            [196, 246.94, 293.66, 369.99],
            [174.61, 220, 261.63, 329.63],
            [164.81, 196, 246.94, 329.63],
          ]
          const chord = chords[Math.floor(s / 4) % 4]
          for (const f of chord) this.synthNote(f, now, .65, .022, 'sine', 1200)
        }
      } else if (this.stationIdx === 3) {
        // Nightdrive Bass: Driving club sub-pulse + crisp lead stabs
        const groove = [55, 55, 110, 55, 65.41, 55, 73.42, 65.41]
        this.synthNote(groove[s % 8], now, .14, .062, 'triangle', 420)
        if (s % 4 === 2) this.synthNote(440, now, .09, .025, 'square', 1800)
      }
    }, 145)
  }

  private synthNote(freq: number, start: number, dur: number, vol: number, type: OscillatorType, cutoff: number) {
    if (!this.context || !this.master) return
    const ctx = this.context
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoff, start)
    filter.frequency.exponentialRampToValueAtTime(cutoff * .35, start + dur)
    gain.gain.setValueAtTime(.0001, start)
    gain.gain.linearRampToValueAtTime(vol, start + .015)
    gain.gain.exponentialRampToValueAtTime(.0001, start + dur)
    osc.connect(filter); filter.connect(gain); gain.connect(this.master)
    osc.start(start); osc.stop(start + dur + .02)
  }

  train(onTrain: boolean) {
    if (this.rush && this.context) this.rush.frequency.setTargetAtTime(onTrain ? 1650 : 648, this.context.currentTime, .85)
  }

  engine(driving: boolean, rpmNorm: number, throttle: number, slip: number) {
    this.inCar = driving
    if (!this.context || !this.engGain || !this.engOsc1 || !this.engOsc2 || !this.engFilter || !this.skidGain) return
    const now = this.context.currentTime
    if (!driving || !this.active) {
      this.engGain.gain.setTargetAtTime(0, now, .08)
      this.skidGain.gain.setTargetAtTime(0, now, .06)
      return
    }
    const baseHz = 44 + clamp(rpmNorm, 0, 1) * 148
    this.engOsc1.frequency.setTargetAtTime(baseHz, now, .04)
    this.engOsc2.frequency.setTargetAtTime(baseHz * 2.01, now, .04)
    this.engFilter.frequency.setTargetAtTime(215 + rpmNorm * 980 + Math.abs(throttle) * 440, now, .05)
    this.engGain.gain.setTargetAtTime(.072 + Math.abs(throttle) * .085 + rpmNorm * .04, now, .06)
    this.skidGain.gain.setTargetAtTime(clamp((slip - .25) * .22, 0, .18), now, .05)
  }

  honk() {
    if (!this.context || !this.master || !this.active) return
    const ctx = this.context, now = ctx.currentTime
    for (const freq of [349.23, 440]) {
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = 'sawtooth'; osc.frequency.value = freq
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 1350
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(.11, now + .02)
      gain.gain.setValueAtTime(.1, now + .26)
      gain.gain.exponentialRampToValueAtTime(.0001, now + .38)
      osc.connect(filter); filter.connect(gain); gain.connect(this.master)
      osc.start(now); osc.stop(now + .4)
    }
  }

  cue() {
    if (!this.context || !this.master || !this.active) return
    const ctx = this.context
    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), start = ctx.currentTime + i * .071
      osc.frequency.value = i ? 659.25 : 493.88
      gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(.091, start + .018)
      gain.gain.exponentialRampToValueAtTime(.0001, start + .49)
      osc.connect(gain); gain.connect(this.master); osc.start(start); osc.stop(start + .51)
    }
  }

  dispose() {
    if (this.radioTimer !== undefined) clearInterval(this.radioTimer)
    void this.context?.close()
  }
}
