// Original sound sources. Short impulses and mechanical cycles are rendered
// once, independently of the animation clock. Long textures get their motion
// from real-time filtering, relative speed and spatialisation.
const tau = Math.PI * 2
const hz = 24000
const noise = () => Math.random() * 2 - 1
const decay = (t: number, k: number) => Math.exp(-t * k)
const env = (t: number, k: number) => Math.min(1, t * 900) * decay(t, k)
const sin = Math.sin

function resonator(freq: number, bandwidth: number) {
  const r = Math.exp((-Math.PI * bandwidth) / hz)
  const a = 2 * r * Math.cos((tau * freq) / hz)
  const b = -r * r
  const c = (1 - r) * Math.sin((tau * freq) / hz)
  let z = 0,
    y = 0
  return (x: number) => {
    const value = a * z + b * y + c * x
    y = z
    z = value
    return value
  }
}

export type Bank = Map<string, Float32Array<ArrayBuffer>>

export function decode(bank: Bank) {
  const table = new Map<string, AudioBuffer>()
  for (const [name, channel] of bank) {
    const buffer = new AudioBuffer({ numberOfChannels: 1, length: channel.length, sampleRate: hz })
    buffer.copyToChannel(channel, 0)
    table.set(name, buffer)
  }
  return table
}

export class Samples {
  readonly table: Bank = new Map()
  private write(name: string, seconds: number, sample: (t: number, i: number) => number, loop = false) {
    const channel = new Float32Array(Math.floor(seconds * hz))
    let peak = 0.00001
    for (let i = 0; i < channel.length; i++) {
      const value = sample(i / hz, i)
      channel[i] = value
      peak = Math.max(Math.abs(value), peak)
    }
    const gain = 0.88 / peak
    for (let i = 0; i < channel.length; i++) {
      const fade = loop ? 1 : Math.min(1, i / 18, (channel.length - 1 - i) / 240)
      channel[i] *= gain * fade
    }
    this.table.set(name, channel)
  }

  constructor() {
    this.write('white', 7.63, noise, true)
    // Pink noise via octave-spaced leaky integrators.
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0
    this.write(
      'pink',
      10.17,
      () => {
        const x = noise()
        b0 = b0 * 0.99886 + x * 0.055518
        b1 = b1 * 0.99332 + x * 0.0750759
        b2 = b2 * 0.969 + x * 0.153852
        b3 = b3 * 0.8665 + x * 0.3104856
        b4 = b4 * 0.55 + x * 0.532952
        b5 = b5 * -0.7616 - x * 0.016898
        return b0 + b1 + b2 + b3 + b4 + b5 + x * 0.5362
      },
      true,
    )
    this.cloth()
    this.contact()
    this.road()
    this.wildlife()
  }

  private cloth() {
    const air = resonator(1870, 1200),
      body = resonator(480, 320)
    let phase = 0
    this.write('cast', 0.29, (t) => {
      const click = noise() * env(t, 310)
      const drive = noise() * env(t, 34)
      const dart = Math.max(0, t - 0.022)
      phase += ((185 + 2210 * decay(dart, 40)) * tau) / hz
      return (
        0.36 * click +
        body(drive) * 6 +
        air(drive) * 1.25 +
        (sin(phase) * 0.23 + sin(phase * 2.18) * 0.1) * env(dart, 33) +
        sin(tau * (53 * t + 2.7 * (1 - decay(t, 47)))) * env(t, 29) * 0.28
      )
    })
    const friction = resonator(1340, 720)
    this.write('travel', 0.185, (t) => friction(noise()) * sin((t / 0.185) * Math.PI) ** 2)
    // Plucked fiber. Each bounce averages neighbouring samples and bleeds
    // a little energy, so the high overtones die before the fundamental.
    for (const [name, count, factor] of [
      ['pluck', 221, 0.913],
      ['unwind', 112, 0.935],
    ] as const) {
      const string = Float32Array.from({ length: count }, noise)
      const skin = resonator(850, 370)
      const cable = resonator(584, 292)
      const pressure = resonator(166, 108)
      this.write(name, 0.74, (t, i) => {
        const p = i % count
        const y = string[p]
        string[p] = (y + string[(p + 1) % count]) * 0.5 * factor
        return (
          (skin(y) * 0.89 + y * 0.11) * decay(t, 14) +
          noise() * env(t, 86) * 0.22 +
          sin(tau * (76 * t + 1.7 * (1 - decay(t, 37)))) * env(t, 26) * 0.36 +
          cable(noise()) * env(t, 24) * 1.46 +
          pressure(noise()) * env(t, 22) * 2.41
        )
      })
    }
    const buff = resonator(643, 700),
      rush = resonator(2020, 1300)
    this.write(
      'fabric',
      0.36,
      (t) =>
        (buff(noise()) + rush(noise()) * 0.48) *
        (1 + 0.42 * sin(t * 217) + 0.3 * noise()) *
        sin((Math.PI * t) / 0.36) ** 2,
    )
    const take = resonator(1350, 780)
    this.write(
      'reel',
      1.1,
      (t) =>
        take(noise()) * (0.38 + 0.42 * Math.max(0, sin(tau * 110 * t)) ** 4) +
        sin(tau * 220 * t) * 0.04 +
        sin(tau * 343.63636 * t) * 0.012,
      true,
    )
  }

  private contact() {
    const resonance: Record<string, number[]> = {
      glass: [753, 1304, 2162, 3490],
      metal: [393, 732, 1307, 2184],
      brick: [241, 449, 663, 1192],
      stone: [193, 389, 1079, 1432],
      wood: [132, 269, 442, 811],
      asphalt: [115, 211, 347, 535],
    }
    for (const [name, modes] of Object.entries(resonance)) {
      const crisp = name === 'glass' || name === 'metal'
      const thump = resonator(252, 180),
        grit = resonator(crisp ? 2460 : 1200, 960)
      this.write(name, 0.46, (t) => {
        const drive = noise()
        let y = 0
        for (let j = 0; j < modes.length; j++)
          y += (sin(tau * modes[j] * t) * decay(t, (crisp ? 19 : 48) + j * 6)) / (j + 2)
        return (
          y * 0.44 +
          thump(drive) * env(t, 39) * 6 +
          grit(drive) * (0.07 + noise() * 0.42 + decay(t, 170)) * env(t, 28) * 3.4
        )
      })
    }
    const strike = resonator(102, 125),
      scuff = resonator(1140, 1400),
      heel = resonator(395, 240)
    this.write('step', 0.34, (t) => {
      const toe = Math.max(0, t - 0.058),
        x = noise()
      return (
        (strike(x) * 4 + heel(x) * 1.95 + scuff(x) * 0.27) * (env(t, 33) + env(toe, 41) * 0.54) +
        0.28 * sin(tau * (66 * t + 1.4 * (1 - decay(t, 69)))) * env(t, 33)
      )
    })
  }

  private road() {
    // Four-stroke exhaust cycle with asymmetrical firings, intake hiss and
    // drivetrain resonance. Playback pitch follows engine load and Doppler.
    const exhaust = resonator(142, 80),
      inlet = resonator(357, 190)
    this.write(
      'motor',
      2,
      (t) => {
        const cycle = t * 38 + 0.036 * sin(tau * 2 * t) + 0.062 * sin(tau * 3.5 * t)
        const spark = Math.max(0, sin(tau * cycle)) ** 10 * (0.8 + 0.2 * sin(tau * cycle * 0.25) + 0.28 * noise())
        return (
          exhaust(spark) * 4 +
          inlet(spark) * 1.4 +
          0.031 * noise() +
          0.14 * sin(tau * cycle) +
          0.1 * sin(tau * 2 * cycle) +
          0.051 * sin(tau * 3 * cycle)
        )
      },
      true,
    )
    const reed = (f: number, t: number) => {
      const x = tau * f * t + 0.31 * sin(tau * 4 * t) + 0.4 * decay(t, 70)
      return sin(x) + 0.58 * sin(2 * x) + 0.82 * sin(3 * x) + 0.44 * sin(5 * x) + 0.32 * sin(8 * x)
    }
    this.write('horn', 0.54, (t) => {
      const hold = Math.min(1, t * 32) * decay(Math.max(0, t - 0.31), 29)
      return (reed(405, t) + reed(509.3, t) * 0.95 + 0.09 * noise()) * hold
    })
    const hiss = resonator(2130, 2140)
    this.write('airbrake', 1.13, (t) => hiss(noise()) * Math.min(1, t * 46) * decay(t, 4) * (1 + 0.28 * sin(91 * t)))
    this.write(
      'siren',
      4,
      (t) => {
        const p = tau * 842 * t - 804 * sin(tau * 0.25 * t)
        return (
          (sin(p) + 0.54 * sin(p * 2) + 0.32 * sin(p * 3) + 0.1 * sin(p * 5)) *
          (0.75 - 0.22 * Math.cos(tau * 0.25 * t))
        )
      },
      true,
    )
    const rumble = resonator(67, 38)
    this.write('train', 5.3, (t) => {
      const track = t * 2.93 + 0.02 * t * t
      const impact = Math.exp(-60 * (track % 1)) + 0.68 * Math.exp(-63 * ((track + 0.73) % 1))
      const n = noise()
      return (
        (rumble(n) * (2 + impact * 4) + 0.06 * n * (0.3 + impact) + 0.034 * sin(tau * (177 * t - 1.6 * t * t))) *
        sin((t / 5.3) * Math.PI) ** 2
      )
    })
    const turbine = resonator(175, 158)
    this.write(
      'rotor',
      2.5,
      (t) => {
        const pulse = Math.max(0, sin(tau * (17.6 * t + 0.07 * sin(tau * 1.2 * t)))) ** 5
        return turbine(noise()) * (0.47 + 1.6 * pulse) + 0.025 * sin(tau * 131.2 * t)
      },
      true,
    )
  }

  private wildlife() {
    let phase = 0
    this.write('bird', 0.89, (t) => {
      const a = Math.max(0, t - 0.253),
        b = Math.max(0, t - 0.57)
      phase += ((2250 + 710 * sin(t * 34) + 120 * sin(t * 116)) * tau) / hz
      const phrase = env(t, 29) + env(a, 18) * 0.57 + env(b, 17) * 0.82
      return (
        (sin(phase) + 0.17 * sin(phase * 2.06) + noise() * 0.07) *
        phrase *
        Math.min(1, t * 54, a > 0 ? a * 48 : 1, b > 0 ? b * 61 : 1)
      )
    })
    // A distant crowd texture uses overlapping, unintelligible syllables.
    // A breathy glottal pulse train is passed through three formant bands.
    const voices = Array.from({ length: 6 }, (_, k) => {
      let ph = Math.random()
      const pitch = 98 + Math.random() * 103
      const a = resonator(404 + k * 43, 120),
        b = resonator(1060 + k * 84, 165),
        c = resonator(2390 + k * 113, 239)
      return (t: number) => {
        const beat = t * (2.36 + k * 0.48) + k * 1.34
        ph = (ph + (pitch + 9 * sin(t * 9 + k) + 7 * sin(beat * 4) + noise() * 1.4) / hz) % 1
        const drive = decay(ph, 19) + noise() * 0.044
        return (
          (a(drive) + 0.8 * b(drive) + 0.5 * c(drive)) *
          Math.max(0, 0.42 + 0.52 * sin(beat * 1.45) + 0.37 * sin(beat * 4.1))
        )
      }
    })
    this.write('crowd', 3.6, (t) => {
      let sum = 0
      for (const voice of voices) sum += voice(t)
      return sum * sin((Math.PI * t) / 3.6) ** 1.3
    })
  }
}
