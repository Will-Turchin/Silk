import { Vector3, type PerspectiveCamera } from 'three'
import { decode, type Bank } from './samples'

export type Mix = { master: number; web: number; wind: number; city: number }
export type Bus = Exclude<keyof Mix, 'master'>
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const scatter = (lo: number, hi: number) => lo + (hi - lo) * Math.random()
export const distanceGain = (d: number, range: number) => 1 / Math.sqrt(1 + (d / range) ** 2)
const target = (p: AudioParam, v: number, t: number, r = 0.055) => p.setTargetAtTime(v, t, r)

function reflections(ctx: AudioContext) {
  // Sparse early returns from opposite sides of the street, then a dense,
  // progressively darker reverberant tail. Energy is normalised per channel.
  const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.43), ctx.sampleRate)
  for (let i = 0; i < 2; i++) {
    const x = ir.getChannelData(i)
    let state = 0,
      power = 0
    for (const t of [0.032, 0.059, 0.089, 0.103, 0.168]) {
      x[Math.floor((t + i * 0.007 + scatter(-0.004, 0.004)) * ctx.sampleRate)] = scatter(0.26, 0.75)
    }
    for (let k = 0; k < x.length; k++) {
      const t = k / ctx.sampleRate
      const tone = Math.exp(-t * 2.1) * 0.59
      state += (scatter(-1, 1) - state) * tone
      if (t > 0.054) x[k] += state * Math.exp(-t * 4.5) * 0.084
      power += x[k] * x[k]
    }
    const scale = 1 / Math.sqrt(power)
    for (let k = 0; k < x.length; k++) x[k] *= scale
  }
  return new ConvolverNode(ctx, { buffer: ir, disableNormalization: true })
}

function place(node: PannerNode, p: Vector3, t: number, smooth = false) {
  if (smooth) {
    target(node.positionX, p.x, t, 0.026)
    target(node.positionY, p.y, t, 0.026)
    target(node.positionZ, p.z, t, 0.026)
  } else {
    node.positionX.value = p.x
    node.positionY.value = p.y
    node.positionZ.value = p.z
  }
}

export class Mixer {
  private readonly samples: Map<string, AudioBuffer>
  readonly limiter: DynamicsCompressorNode
  readonly output: GainNode
  private readonly buses: Record<Bus, GainNode>
  private readonly aux: GainNode
  private readonly direction = new Vector3()
  private readonly up = new Vector3()
  private voices = 0
  readonly eye = new Vector3()
  readonly right = new Vector3()
  constructor(
    readonly ctx: AudioContext,
    bank: Bank,
  ) {
    this.samples = decode(bank)
    const gain = (level = 1) => new GainNode(ctx, { gain: level })
    this.buses = { wind: gain(), web: gain(), city: gain() }
    this.output = gain(0)
    const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 29, Q: -2 })
    const limiter = (this.limiter = new DynamicsCompressorNode(ctx, {
      threshold: -12,
      knee: 8,
      ratio: 14,
      attack: 0.0025,
      release: 0.18,
    }))
    this.output.connect(hp).connect(limiter).connect(ctx.destination)
    const verb = reflections(ctx)
    this.aux = gain(0.18)
    for (const bus of ['web', 'wind', 'city'] as const) {
      this.buses[bus].connect(this.output)
      this.buses[bus].connect(gain(bus === 'web' ? 1 : bus === 'wind' ? 0.17 : 0.64)).connect(verb)
    }
    verb.connect(this.aux).connect(this.output)
  }

  listen(camera: PerspectiveCamera) {
    const p = camera.getWorldPosition(this.eye)
    const f = camera.getWorldDirection(this.direction)
    const u = this.up.setFromMatrixColumn(camera.matrixWorld, 1)
    this.right.setFromMatrixColumn(camera.matrixWorld, 0)
    const l = this.ctx.listener,
      now = this.ctx.currentTime
    target(l.positionX, p.x, now, 0.026)
    target(l.positionY, p.y, now, 0.026)
    target(l.positionZ, p.z, now, 0.026)
    target(l.forwardX, f.x, now, 0.023)
    target(l.forwardY, f.y, now, 0.023)
    target(l.forwardZ, f.z, now, 0.023)
    target(l.upX, u.x, now, 0.023)
    target(l.upY, u.y, now, 0.023)
    target(l.upZ, u.z, now, 0.023)
  }

  setLevels(mix: Mix, canyon: number, speed: number) {
    const now = this.ctx.currentTime
    target(this.output.gain, clamp(mix.master), now, 0.055)
    target(this.buses.web.gain, clamp(mix.web), now)
    target(this.buses.wind.gain, clamp(mix.wind), now)
    target(this.buses.city.gain, clamp(mix.city) * (1 - 0.25 * speed), now)
    target(this.aux.gain, 0.07 + 0.21 * canyon, now, 0.21)
  }

  loop(bus: Bus, sample: string, filter: BiquadFilterType = 'lowpass', q = 0.1, spatial = false) {
    return new Loop(this.ctx, this.buses[bus], this.samples.get(sample)!, filter, q, spatial)
  }

  cue(bus: Bus, name: string, volume: number, source: number | Vector3 = 0, rate = 1, delay = 0, cutoff = 10400) {
    if (volume < 0.001 || this.voices > 42) return
    const ctx = this.ctx
    const voice = new AudioBufferSourceNode(ctx, { buffer: this.samples.get(name), playbackRate: rate })
    const level = new GainNode(ctx, { gain: volume })
    const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cutoff, Q: -3 })
    const pan =
      typeof source === 'number'
        ? new StereoPannerNode(ctx, { pan: source })
        : new PannerNode(ctx, { panningModel: 'HRTF', rolloffFactor: 0 })
    if (pan instanceof PannerNode && typeof source !== 'number') place(pan, source, ctx.currentTime)
    voice.connect(level).connect(filter).connect(pan).connect(this.buses[bus])
    voice.start(ctx.currentTime + delay)
    this.voices++
    voice.onended = () => {
      this.voices--
      voice.disconnect()
      level.disconnect()
      filter.disconnect()
      pan.disconnect()
    }
  }
}

// Sources are started once. Interpolated parameter updates decouple audio
// from render-time fluctuations and keep the number of voices bounded.
export class Loop {
  private signal: AudioBufferSourceNode
  private level: GainNode
  private filter: BiquadFilterNode
  private pan: StereoPannerNode | PannerNode
  constructor(
    private ctx: AudioContext,
    dest: GainNode,
    sample: AudioBuffer,
    type: BiquadFilterType,
    q: number,
    spatial: boolean,
  ) {
    this.signal = new AudioBufferSourceNode(ctx, { buffer: sample, loop: true })
    this.filter = new BiquadFilterNode(ctx, { type, Q: q, frequency: 700 })
    this.level = new GainNode(ctx, { gain: 0 })
    this.pan = spatial ? new PannerNode(ctx, { panningModel: 'HRTF', rolloffFactor: 0 }) : new StereoPannerNode(ctx)
    this.signal.connect(this.filter).connect(this.level).connect(this.pan).connect(dest)
    this.signal.start(0, Math.random() * sample.duration)
  }
  set(gain: number, cutoff: number, rate: number, source: number | Vector3 = 0, smooth = 0.065) {
    const t = this.ctx.currentTime
    target(this.level.gain, gain, t, smooth)
    if (gain < 0.00001) return
    target(this.filter.frequency, cutoff, t, smooth)
    target(this.signal.playbackRate, rate, t, smooth)
    if (this.pan instanceof PannerNode) {
      if (typeof source !== 'number') place(this.pan, source, t, true)
    } else if (typeof source === 'number') target(this.pan.pan, Math.min(1, Math.max(-1, source)), t, smooth)
  }
}
