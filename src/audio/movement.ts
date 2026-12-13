import { Vector3 } from 'three'
import type { Player, PlayerEvent } from '../physics'
import { type Mixer, clamp, scatter, distanceGain } from './mixer'

// One neighbourhood pass drives facade wash, the reverb send, ground skim and
// rooftop ventilation. The currently attached surfaces are actual city solids.
export class Surroundings {
  private relative = new Vector3()
  private last = new Vector3()
  readonly vent = new Vector3()
  speed = 0
  fall = 0
  pressure = 0
  gust = 0
  altitude = 0
  canyon = 0
  ground = 0
  wall = 0
  pan = 0
  side = 0
  motor = 0
  load = 0
  update(mix: Mixer, dt: number, t: number, player: Player) {
    const p = player.position,
      v = player.velocity
    const fast = v.length()
    const accel = clamp(this.last.distanceTo(v) / (Math.max(0.005, dt) * 85))
    this.pressure += (accel - this.pressure) * (1 - Math.exp(-11 * dt))
    this.last.copy(v)
    this.speed = clamp(fast / 68)
    this.fall = clamp(-v.y / 58)
    this.load = clamp(Math.max(player.webs[0]?.tension || 0, player.webs[1]?.tension || 0) / 70)
    this.altitude = clamp(p.y / 220)
    this.gust =
      0.5 +
      0.23 * Math.sin(0.83 * t) +
      0.19 * Math.sin(1.43 * t + 0.23 * p.x) +
      0.08 * Math.sin(0.53 * t - 0.12 * p.z)
    this.relative.set(2.8 + this.gust * 3, 0, -2.1 - this.gust * 2).sub(v)
    this.side = this.relative.dot(mix.right) / Math.max(8, this.relative.length())
    let distance = 66,
      x = 0,
      z = 0,
      floor = p.y,
      motor = 50,
      blockage = 0
    for (const box of player.world.around(p, 64)) {
      const a = box.min,
        b = box.max
      const dx = Math.max(a.x - p.x, Math.min(0, b.x - p.x))
      const dz = Math.max(a.z - p.z, Math.min(0, b.z - p.z))
      const dy = Math.max(a.y - p.y, Math.min(0, b.y - p.y))
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (b.y < p.y && dx === 0 && dz === 0) floor = Math.min(floor, -dy)
      if (d < distance && (dx || dz)) {
        distance = d
        x = dx
        z = dz
      }
      if (b.y > p.y && b.y - a.y > 5) blockage += clamp(1 - d / 60) * clamp((b.y - p.y) / 30)
      if (box.material === 'metal' && d < motor && b.x - a.x > 2 && b.z - a.z > 2) {
        motor = d
        this.vent.addVectors(a, b).multiplyScalar(0.5)
      }
    }
    this.canyon = clamp(0.33 * blockage)
    this.motor = (1 - motor / 50) ** 2
    this.ground = clamp(1 - floor / 20)
    this.wall = clamp(1 - distance / 31) ** 2
    this.pan = (x * mix.right.x + z * mix.right.z) / Math.max(0.01, distance)
  }
}

export class Air {
  private readonly bands
  private previousWall = 0
  private pass = 0
  private flap = 0
  constructor(private mix: Mixer) {
    this.bands = [-1, 1].map((side) => ({
      side,
      low: mix.loop('wind', 'pink', 'lowpass', 0.6),
      mid: mix.loop('wind', 'pink', 'bandpass', 0.76),
      high: mix.loop('wind', 'white', 'bandpass', 0.52),
      edge: mix.loop('wind', 'pink', 'bandpass', 1.55),
    }))
  }

  update(a: Surroundings, time: number) {
    const { speed, pressure, altitude, load, fall, wall, canyon, gust, ground } = a
    const energy = 0.77 * speed + 0.21 * speed * speed + 0.15 * fall
    const breeze = 0.028 + 0.09 * altitude + 0.065 * gust
    for (const { side, low, mid, high, edge } of this.bands) {
      const turbulence = Math.sin(8.1 * time + side) + 0.5 * Math.sin(16.23 * time - 2 * side)
      const head = 1 - 0.29 * side * a.side
      const level = head * (1 + 0.11 * gust + 0.044 * turbulence)
      const buffet = 0.92 + 0.1 * pressure + 0.13 * ground * speed + 0.11 * wall * speed
      low.set(
        level * buffet * (0.12 * breeze + 0.58 * energy),
        92 + 148 * speed + 29 * turbulence,
        0.82 + 0.31 * energy + 0.09 * side,
        side * 0.46,
        0.104,
      )
      mid.set(
        level * (breeze * 0.31 + 0.5 * energy),
        267 + 617 * energy + 110 * pressure + 71 * turbulence,
        1.03 + 0.15 * side + 0.29 * speed,
        side * 0.76,
      )
      high.set(
        level * (0.014 * breeze + 0.079 * energy * energy + 0.021 * load + 0.036 * wall * speed),
        1660 + energy * 2310 + 290 * turbulence,
        0.88 + 0.09 * gust + 0.14 * side,
        side * 0.89,
      )
      edge.set(
        (0.047 * canyon + 0.071 * ground + 0.34 * wall) * speed * (1 + side * a.pan * 0.5),
        362 + 320 * speed + 1170 * wall,
        0.71 + 0.24 * speed + 0.1 * side,
        side * 0.53 + a.pan * 0.38,
        0.036,
      )
    }
    if (speed > 0.38 && wall > 0.45 && wall > this.previousWall && time > this.pass) {
      this.mix.cue('wind', 'fabric', speed * 0.29, a.pan, 0.67 + speed * 0.36, 0, 3000)
      this.pass = time + 0.64
    }
    this.previousWall = wall
    if (time > this.flap && speed > 0.24) {
      this.mix.cue('wind', 'fabric', 0.038 * speed + 0.038 * pressure, scatter(-0.84, 0.84), scatter(0.85, 1.64))
      this.flap = time + scatter(0.28, 1.6) / (speed + 0.36)
    }
  }
}

export class Foley {
  private readonly fibers
  private readonly motor
  private steps = 0
  private foot = 1
  private readonly pulls = [0, 0]
  private readonly direction = new Vector3()
  constructor(private mix: Mixer) {
    this.fibers = [-1, 1].map(() => ({
      friction: mix.loop('web', 'pink', 'bandpass', 4),
      strain: mix.loop('web', 'pink', 'bandpass', 12),
    }))
    this.motor = mix.loop('web', 'reel', 'lowpass', 0.6)
  }

  private event(e: PlayerEvent, time: number) {
    const audio = this.mix
    const level = clamp(e.speed / 44)
    const pan = e.side * 0.36
    const d = e.point.distanceTo(audio.eye)
    const pitch = scatter(0.91, 1.14)
    const mat = ['glass', 'metal', 'brick', 'wood', 'stone'].includes(e.material) ? e.material : 'asphalt'
    switch (e.kind) {
      case 'attach':
        audio.cue('web', 'cast', 0.69, pan, pitch)
        audio.cue('web', 'travel', 0.24, pan * 1.55, pitch, 0.008)
        audio.cue(
          'web',
          mat,
          0.52 * distanceGain(d, 85),
          e.point,
          pitch,
          0.044 + d / 1580,
          8450 - clamp(d / 175) * 4400,
        )
        audio.cue('web', 'pluck', 0.28, pan, pitch, 0.069)
        break
      case 'taut': {
        const i = e.side < 0 ? 0 : 1
        if (time < this.pulls[i]) break
        audio.cue('web', 'pluck', 0.28 + level * 0.26, pan * 1.4, pitch * (0.76 + level * 0.68))
        audio.cue('web', 'fabric', 0.079, pan, pitch + 0.26)
        this.pulls[i] = time + 0.21
        break
      }
      case 'release':
        audio.cue('web', 'unwind', 0.45, pan * 1.25, pitch)
        audio.cue('web', 'fabric', 0.15, pan, pitch * 1.5)
        break
      case 'hit':
      case 'land':
        audio.cue('web', 'step', 0.22 + 0.54 * level, 0, pitch * 0.79)
        audio.cue('web', mat, 0.17 + 0.26 * level, 0, pitch * 0.7, 0.013, 3210)
        audio.cue('web', 'fabric', 0.1 + 0.1 * level, scatter(-0.6, 0.6), pitch)
        this.steps = 0.1
        break
      case 'jump':
        audio.cue('web', 'step', 0.24, 0.22, pitch * 0.93)
        audio.cue('wind', 'fabric', 0.12, -0.12, pitch * 0.91)
        break
    }
  }

  update(player: Player, a: Surroundings, retract: boolean, time: number, dt: number) {
    for (const e of player.events) this.event(e, time)
    if (player.grounded && player.velocity.lengthSq() > 1) {
      this.steps += (5 + Math.min(7, player.velocity.length()) * 1.2) * dt
      if (this.steps >= Math.PI) {
        this.foot *= -1
        this.mix.cue('web', 'step', 0.14 + a.speed * 0.12, this.foot * 0.27, scatter(0.88, 1.17))
        this.steps %= Math.PI
      }
    }
    let reeling = 0
    for (let i = 0; i < 2; i++) {
      const w = player.webs[i],
        { strain, friction } = this.fibers[i]
      if (!w) {
        strain.set(0, 430, 1)
        friction.set(0, 920, 1)
        continue
      }
      const side = i === 0 ? -1 : 1
      const load = clamp(w.tension / 87)
      const pan =
        0.27 * side + 0.53 * this.direction.subVectors(w.pivot, this.mix.eye).normalize().dot(this.mix.right)
      const pitch = 144 + 221 * Math.sqrt(load) + 1200 / (w.freeLength + 4) + 6 * Math.sin(time * 34)
      strain.set(load * 0.25, pitch, 0.87 + load * 0.48, pan, 0.042)
      friction.set(load * (0.12 + 0.09 * a.speed), pitch * 2.48, 0.93 + 0.14 * side, pan, 0.041)
      if (retract && w.freeLength > 2.9) reeling = 0.11 + 0.16 * load
    }
    this.motor.set(reeling, 3120, 1.09 - 0.39 * a.load, 0, 0.06)
  }
}
