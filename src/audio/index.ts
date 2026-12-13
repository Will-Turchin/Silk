import theme from './leap.mp3?inline'
import type { PerspectiveCamera } from 'three'
import type { Player } from '../physics'
import { Mixer, type Mix } from './mixer'
import { Samples, type Bank } from './samples'
import BankWorker from './bank.worker.ts?worker&inline'
import { Air, Foley, Surroundings } from './movement'
import { Streets, type TrafficSource } from './streets'

class Stage {
  readonly mixer: Mixer
  readonly streets: Streets
  readonly air: Air
  readonly foley: Foley
  readonly space = new Surroundings()
  constructor(bank: Bank) {
    this.mixer = new Mixer(new AudioContext({ latencyHint: 'interactive' }), bank)
    this.air = new Air(this.mixer)
    this.foley = new Foley(this.mixer)
    this.streets = new Streets(this.mixer)
  }
}

export class Sound {
  mix: Mix = { master: 0.78, wind: 0.72, web: 0.82, city: 0.82 }
  private stage?: Stage
  private music?: HTMLAudioElement
  musicLevel = 0.76
  private introBus?: GainNode
  opening(position: number) {
    if (!this.stage) return
    const { mixer } = this.stage
    if (!this.music) {
      this.music = new Audio(theme)
      this.introBus = mixer.ctx.createGain()
      mixer.ctx.createMediaElementSource(this.music).connect(this.introBus).connect(mixer.output)
    }
    this.music.currentTime = position
    this.introBus!.gain.value = this.musicLevel
    void this.music.play().catch(() => {})
  }
  beat(t: number, dt: number) {
    const music = this.music
    if (!this.stage || !music) return
    if (!music.paused && music.readyState >= 3 && Math.abs(music.currentTime - t) > 0.19) music.currentTime = t
    const m = this.stage.mixer
    if (t >= 7.74 && t - dt < 7.74) {
      m.cue('web', 'cast', 0.76, 0.28)
      m.cue('web', 'travel', 0.31, 0.52)
    }
    if (t >= 8 && t - dt < 8) m.cue('web', 'pluck', 0.57, 0.31, 0.79)
    if (t >= 9.68 && t - dt < 9.68) m.cue('web', 'unwind', 0.44, 0.16)
    if (t >= 11.17 && t - dt < 11.17) m.cue('web', 'step', 0.7, 0, 0.74)
  }
  stopOpening() {
    this.music?.pause()
  }
  private sleep?: number
  private active = false
  private clock = 0
  private elapsed = 0
  private bank?: Bank
  private worker?: Worker

  constructor() {
    // Build the PCM while the city compiles. The AudioContext is created only
    // inside the first user gesture. A blocked worker falls back to local DSP.
    if (typeof Worker === 'undefined' || typeof AudioContext === 'undefined') return
    try {
      const worker = (this.worker = new BankWorker())
      worker.onmessage = (event: MessageEvent<Bank>) => {
        if (!this.stage) this.bank = event.data
        worker.terminate()
        this.worker = undefined
      }
      worker.onerror = () => worker.terminate()
    } catch {
      /* Start will build the same bank locally. */
    }
  }

  start() {
    if (typeof AudioContext === 'undefined') return
    if (!this.stage) {
      this.worker?.terminate()
      this.worker = undefined
      this.stage = new Stage(this.bank || new Samples().table)
      this.bank = undefined
    }
    clearTimeout(this.sleep)
    this.active = true
    this.clock = 0
    void this.stage.mixer.ctx.resume()
  }

  pause() {
    this.stopOpening()
    this.active = false
    if (!this.stage) return
    const { output, ctx } = this.stage.mixer
    output.gain.setTargetAtTime(0, ctx.currentTime, 0.018)
    clearTimeout(this.sleep)
    this.sleep = window.setTimeout(() => {
      if (!this.active) void ctx.suspend()
    }, 130)
  }

  update(
    dt: number,
    time: number,
    camera: PerspectiveCamera,
    player: Player,
    traffic: readonly TrafficSource[],
    retract: boolean,
    rain: boolean,
  ) {
    if (!this.active || !this.stage) return
    const { mixer, air, space, streets, foley } = this.stage
    this.clock -= dt
    this.elapsed += dt
    // Foley never skips a physics event. Dynamic continuous parameters can run
    // at a lower rate since each target is interpolated on the audio thread.
    if (this.clock <= 0) {
      mixer.listen(camera)
      space.update(mixer, this.elapsed, time, player)
      mixer.setLevels(this.mix, space.canyon, space.speed)
      air.update(space, time)
      streets.update(player, traffic, space, time, rain)
      this.clock = 1 / 44
      this.elapsed = 0
    }
    foley.update(player, space, retract, time, dt)
  }
}
