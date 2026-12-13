import { flightPath } from '../world/air'
import { Vector3 } from 'three'
import type { Player } from '../physics'
import { type Mixer, type Loop, clamp, distanceGain, scatter } from './mixer'
import type { Surroundings } from './movement'

export type TrafficSource = {
  position: Vector3
  velocity: Vector3
  kind: string
  braking: boolean
  horn: boolean
}

const delta = new Vector3(),
  relative = new Vector3()
function shift(player: Player, source: TrafficSource, distance: number) {
  const n = delta.subVectors(source.position, player.position).divideScalar(Math.max(1, distance))
  return Math.max(0.73, Math.min(1.43, 343 / (343 + relative.subVectors(source.velocity, player.velocity).dot(n))))
}

class Engine {
  private readonly exhaust: Loop
  private readonly tire: Loop
  private brake = false
  private damped = false
  private probe = 0
  private body = 1
  private readonly source = new Vector3()
  car?: TrafficSource
  constructor(private mix: Mixer) {
    this.exhaust = mix.loop('city', 'motor', 'lowpass', 0.12, true)
    this.tire = mix.loop('city', 'pink', 'bandpass', 0.63, true)
  }

  update(car: TrafficSource | undefined, player: Player, time: number, rain: boolean) {
    if (!car) {
      this.car = undefined
      this.exhaust.set(0, 500, 1)
      this.tire.set(0, 600, 1)
      return
    }
    if (this.car !== car) {
      this.body = scatter(0.85, 1.17)
      this.probe = 0
      this.brake = car.braking
      this.car = car
    }
    this.source.copy(car.position)
    this.source.y += 0.63
    if (time >= this.probe) {
      this.damped = !!player.world.raycast(player.position, this.source)
      this.probe = time + 0.11
    }
    const d = this.source.distanceTo(player.position)
    const attenuation = distanceGain(d, 7.4) * (this.damped ? 0.27 : 1) * clamp(1.4 - d / 112)
    const rev = clamp(car.velocity.length() / 14)
    const diesel = car.kind === 'bus' || car.kind === 'truck'
    const pitch = shift(player, car, d) * this.body
    const rate = (0.71 + rev * 0.89) * (diesel ? 0.68 : 1) * pitch
    const color = this.damped ? 386 : engineCutoff(diesel, rev) * (1.13 - clamp(d / 110) * 0.56)
    this.exhaust.set(attenuation * (diesel ? 0.21 : 0.121) * (1 + rev * 0.35), color, rate, this.source)
    this.tire.set(
      attenuation * rev * (rain ? 0.29 : 0.167),
      this.damped ? 430 : 861 + 964 * rev,
      0.84 + rev * 0.29,
      this.source,
    )
    if (!this.brake && car.braking && diesel && rev > 0.3)
      this.mix.cue('city', 'airbrake', attenuation * 0.18, this.source, pitch)
    this.brake = car.braking
  }
}
const engineCutoff = (diesel: boolean, rev: number) => (diesel ? 510 : 960) + rev * 1100

export class Streets {
  private readonly motors: Engine[]
  private readonly siren
  private readonly fan
  private readonly building
  private readonly beds
  private readonly rotor
  private readonly aircraft = new Vector3()
  private readonly hornTimes = new WeakMap<TrafficSource, number>()
  private readonly nearby: TrafficSource[] = []
  private readonly sounds: Record<string, number> = {}
  private readonly point = new Vector3()
  private nextHorn = 0

  constructor(private mix: Mixer) {
    this.motors = Array.from({ length: 5 }, () => new Engine(mix))
    this.siren = mix.loop('city', 'siren', 'lowpass', -0.7, true)
    this.fan = mix.loop('city', 'pink', 'bandpass', 0.74, true)
    this.building = mix.loop('city', 'motor', 'lowpass', -0.8, true)
    this.rotor = mix.loop('city', 'rotor', 'lowpass', -1, true)
    this.beds = [-1, 1].map((side) => ({
      side,
      distant: mix.loop('city', 'pink', 'lowpass', -0.8),
      rain: mix.loop('city', 'white', 'bandpass', 0.46),
      water: mix.loop('city', 'pink', 'bandpass', 0.83),
      wash: mix.loop('city', 'pink', 'bandpass', 0.81),
    }))
  }

  private traffic(player: Player, cars: readonly TrafficSource[], time: number, rain: boolean) {
    this.nearby.length = 0
    let emergency: TrafficSource | undefined
    for (const car of cars) {
      if (car.kind === 'bike') continue
      if (car.kind === 'siren') emergency = car
      if (car.horn && time > this.nextHorn && time > (this.hornTimes.get(car) || 0)) {
        const d = car.position.distanceTo(player.position)
        const behind = player.world.raycast(player.position, car.position)
        const pitch = shift(player, car, d) * scatter(0.84, 1.12)
        this.mix.cue('city', 'horn', 0.318 * distanceGain(d, 21), car.position, pitch, d / 343, behind ? 860 : 3810)
        this.hornTimes.set(car, time + 8)
        this.nextHorn = time + scatter(0.85, 2.5)
      }
      if (this.nearby.length < 5 && car.position.distanceToSquared(player.position) < 152 ** 2) this.nearby.push(car)
    }
    if (emergency) {
      const d = emergency.position.distanceTo(player.position)
      this.siren.set(
        0.11 * distanceGain(d, 29),
        4850 - clamp(d / 160) * 3310,
        shift(player, emergency, d),
        emergency.position,
        0.24,
      )
    } else this.siren.set(0, 1280, 1, 0, 0.29)

    // A changing sort order must not move an engine between the listener's
    // ears. Reserve slots by source identity before giving out vacant ones.
    for (const motor of this.motors) {
      const k = motor.car ? this.nearby.indexOf(motor.car) : -1
      if (k < 0) motor.car = undefined
      else this.nearby.splice(k, 1)
    }
    for (const motor of this.motors) motor.update(motor.car || this.nearby.pop(), player, time, rain)
  }

  private due(name: string, time: number, min: number, max: number) {
    const next = this.sounds[name]
    if (next === undefined) {
      this.sounds[name] = time + scatter(0.28, min)
      return false
    }
    if (time < next) return false
    this.sounds[name] = time + scatter(min, max)
    return true
  }

  update(player: Player, cars: readonly TrafficSource[], a: Surroundings, time: number, rain: boolean) {
    this.traffic(player, cars, time, rain)
    const p = player.position
    const street = distanceGain(p.y, 31),
      neighborhood = distanceGain(p.y, 118)
    const park = p.z < -1512 && Math.abs(p.x) < 344
    const waterfront =
      clamp((Math.abs(p.x) - 1180) / 151 + Math.max(0, (p.z - 1880) / 1700)) *
      distanceGain(p.y, 69) *
      (1 - 0.83 * a.canyon)
    const urban = (park ? 0.48 : 1) * (1 - 0.79 * waterfront)
    const traffic = urban * (0.14 + 0.42 * neighborhood + 0.44 * street)
    const walls = clamp(a.canyon + 0.31 * a.wall)
    for (const { side, distant, water, wash, rain: drops } of this.beds) {
      const pulse = 1 + 0.165 * Math.sin(0.73 * time + side) + 0.09 * Math.sin(2.55 * time + side)
      distant.set(
        (0.125 + 0.176 * traffic) * pulse,
        203 + 173 * traffic,
        0.87 + 0.16 * side + 0.07 * a.gust,
        side * 0.64,
        0.42,
      )
      wash.set(
        0.21 * traffic * pulse,
        540 + 602 * street + 96 * side + 0.07 * pulse,
        0.82 + 0.045 * side,
        side * 0.83,
        0.27,
      )
      water.set(
        waterfront * 0.178 * (0.7 + 0.3 * Math.sin(time * 1.7 + side)),
        412 + 190 * a.gust,
        0.76 + 0.17 * side,
        side * 0.68,
        0.34,
      )
      drops.set(
        rain ? 0.065 + 0.041 * street : 0,
        2010 + 218 * side + 329 * a.gust,
        1 + 0.14 * side,
        side * 0.81,
        0.48,
      )
    }
    this.fan.set(0.16 * a.motor, 457 + 40 * a.gust, 0.96, a.vent, 0.23)
    this.building.set(0.059 * a.motor, 261, 0.78, a.vent, 0.23)
    const phase = (time + 6) % 68
    flightPath(this.aircraft, time)
    this.rotor.set(
      0.082 * distanceGain(this.aircraft.distanceTo(p), 136) * clamp(Math.min(phase, 68 - phase) / 8),
      713 + 284 * (1 - walls),
      0.97 + 0.12 * Math.cos(phase * 0.098),
      this.aircraft,
      0.64,
    )

    // Short environmental accents share the scene clock. Their source stays
    // in world space as the listener flies past.
    const spot = (r: number, y: number) => {
      const angle = scatter(0, Math.PI * 2)
      return this.point.set(p.x + r * Math.cos(angle), y, p.z + r * Math.sin(angle))
    }
    if (this.due('train', time, 15, 38)) {
      const track = Math.round(p.x / 344) * 344
      const loc = this.point.set(track, -7, p.z + scatter(-17, 17))
      this.mix.cue(
        'city',
        'train',
        0.26 * distanceGain(p.distanceTo(loc), 36) * urban,
        loc,
        scatter(0.8, 1.22),
        0,
        421,
      )
    }
    if (this.due('bird', time, park ? 1.8 : 5, park ? 7 : 18) && !rain && a.speed < 0.41) {
      this.mix.cue(
        'city',
        'bird',
        (park ? 0.075 : 0.037) * (0.35 + 0.65 * a.ground),
        spot(scatter(9, 24), p.y + 4),
        scatter(0.78, 1.21),
      )
    }
    if (this.due('crowd', time, 2.17, 4.78)) {
      const x = Math.round(p.x / 172) * 172,
        z = Math.round(p.z / 84) * 84
      const loc =
        Math.abs(p.x - x) < 18
          ? this.point.set(x + (p.x < x ? -14 : 14), 1.64, p.z + scatter(-12, 12))
          : this.point.set(p.x + scatter(-9, 9), 1.64, z + (p.z < z ? -9 : 9))
      this.mix.cue(
        'city',
        'crowd',
        0.14 * distanceGain(loc.distanceTo(p), 13) * urban,
        loc,
        scatter(0.83, 1.16),
        0,
        1800,
      )
    }
    if (this.due('horn', time, 6, 15)) {
      this.mix.cue(
        'city',
        'horn',
        0.049 * urban * (0.3 + 0.7 * neighborhood),
        spot(84, 1.1),
        scatter(0.8, 1.15),
        0.22,
        870 + street * 774,
      )
    }
    if (this.due('works', time, 22, 61) && !park) {
      const loc = spot(59, 27)
      for (let i = 0; i < 4; i++)
        this.mix.cue(
          'city',
          'metal',
          0.059 * neighborhood * urban,
          loc,
          scatter(0.47, 0.61),
          i * 0.44 + scatter(0, 0.06),
          1350,
        )
    }
  }
}
