import * as T from 'three'
import { A, B, Block, key, random, avenue, transverse, junction } from './model'

export function phase(i: number, j: number, time: number) {
  return (time + 60048 + i * 11 + j * 6) % 54
}
export function light(phase: number, avenue: boolean) {
  if (avenue) return phase < 28 ? 2 : phase < 31 ? 1 : 0
  return phase < 32 ? 0 : phase < 50 ? 2 : phase < 53 ? 1 : 0
}
export const dx = [0, 1, 0, -1],
  dz = [1, 0, -1, 0]
export const dirAngle = Math.PI / 2
export type Kind = 'car' | 'taxi' | 'bus' | 'van' | 'truck' | 'siren' | 'bike'
const paint = [
  0xe8e7e0, 0xecece8, 0xd6d7d6, 0x929a9f, 0x415162, 0x313540, 0x485054, 0x171c23, 0x22222a, 0x7e2729, 0xc1b4a8,
  0x1e374b,
]
export const carPaint = (n: number) => paint[Math.floor(n * paint.length)]
export const size = { car: 4.57, taxi: 4.57, bus: 10.8, van: 5.35, truck: 6.55, siren: 5.35, bike: 1.94 }
export type Source = { position: T.Vector3; velocity: T.Vector3; kind: Kind; braking: boolean; horn: boolean }
export interface Vehicle extends Source {
  i: number
  j: number
  dir: number
  lane: number
  s: number
  speed: number
  target: number
  length: number
  color: number
  dist2: number
  spin: number
  heading: number
  turn: boolean
  curve: number
  segment: number
  following: Vehicle | null
  hornTime: number
  seed: number
}
const laneWidth = (d: number, l: number) => (d % 2 === 1 ? 2.2 : [1.83, 5.49, 8.36][l])
const span = (d: number) => (d % 2 === 1 ? A : B)
const stop = (d: number) => (d % 2 === 1 ? 17.55 : 12.65)
const bucket = (i: number, j: number, d: number, l: number) => key(i, j) * 16 + d * 4 + l
const openLane = (i: number, j: number, d: number) =>
  d % 2 === 0 ? avenue(i, j - (d === 2 ? 1 : 0)) : transverse(i - (d === 3 ? 1 : 0), j)
const rightTurn = (i: number, j: number, d: number, wantsTurn: boolean) => {
  const x = i + dx[d],
    z = j + dz[d]
  return (wantsTurn || !openLane(x, z, d)) && openLane(x, z, (d + 3) % 4)
}

/** A lane queue spans one light-to-light segment. Each vehicle also queries the rear
 * of its destination queue, so queues stop short of a blocked intersection. */
export class Traffic {
  vehicles: Vehicle[] = []
  audioSources: Vehicle[] = []
  private tails = new Map<number, Vehicle>()
  private readonly roads = new Set<number>()
  private loaded = new Set<number>()
  private ci = Infinity
  private cj = Infinity
  private pool: Vehicle[] = []
  private inlets: { i: number; j: number; d: number; l: number; next: number; r: () => number }[] = []
  constructor(blocks: Block[]) {
    for (const b of blocks) this.roads.add(key(b.i, b.j))
  }
  private spawn(i: number, j: number, d: number, l: number, s: number, r: () => number) {
    const bike = l === 2,
      cross = d % 2 === 1,
      q = r()
    const kind: Kind = bike
      ? 'bike'
      : q < 0.27
        ? 'taxi'
        : q < 0.292 && !cross && l === 1
          ? 'bus'
          : q < 0.33
            ? 'truck'
            : q < 0.397
              ? 'van'
              : q < 0.408
                ? 'siren'
                : 'car'
    const target = bike ? 3.7 + r() * 3 : kind === 'bus' ? 10 + r() * 2 : (cross ? 9 : 12) + r() * 4
    const car = this.pool.pop() ?? ({ position: new T.Vector3(), velocity: new T.Vector3() } as Vehicle)
    Object.assign(car, {
      i,
      j,
      dir: d,
      lane: l,
      s,
      speed: target * 0.76,
      target,
      kind,
      length: size[kind],
      color:
        kind === 'taxi'
          ? 0xffab0d
          : kind === 'siren'
            ? 0xfcf4ef
            : kind === 'bus'
              ? 0xc3d2dd
              : kind === 'truck'
                ? 0xdcdad0
                : carPaint(r()),
      dist2: 0,
      spin: r() * 6,
      heading: d * dirAngle,
      turn: rightTurn(i, j, d, !bike && (cross || l === 1) && r() < 0.174),
      curve: 0,
      segment: bucket(i, j, d, l),
      following: null,
      braking: false,
      horn: false,
      hornTime: -1,
      seed: r(),
    })
    this.vehicles.push(car)
  }
  private stream(eye: T.Vector3, time: number) {
    const ci = Math.round(eye.x / 60),
      cj = Math.round(eye.z / 60)
    if (this.ci === ci && this.cj === cj) return
    this.ci = ci
    this.cj = cj
    const ii = Math.round(eye.x / A),
      jj = Math.round(eye.z / B)
    const next = new Set<number>()
    this.inlets.length = 0
    for (let i = ii - 5; i <= ii + 5; i++)
      for (let j = jj - 8; j <= jj + 8; j++) {
        const id = key(i, j)
        if (!this.roads.has(id) || (i * A - ci * 60) ** 2 + (j * B - cj * 60) ** 2 > 631 ** 2) continue
        next.add(id)
        const r = random(id ^ 0x170ff)
        for (let d = 0; d < 4; d++) {
          if (!this.roads.has(key(i + dx[d], j + dz[d])) || !openLane(i, j, d)) continue
          const cross = d % 2 === 1
          const boundary =
            !this.roads.has(key(i - dx[d], j - dz[d])) ||
            !openLane(i - dx[d], j - dz[d], d) ||
            ((i - dx[d]) * A - ci * 60) ** 2 + ((j - dz[d]) * B - cj * 60) ** 2 > 631 ** 2
          for (let l = 0; l < (cross ? 1 : 3); l++) {
            if (boundary) {
              const flow = random(bucket(i, j, d, l) ^ Math.floor(time))
              this.inlets.push({ i, j, d, l, next: time + flow() * 8, r: flow })
            }
            if (this.loaded.has(id)) continue
            const bike = l === 2
            for (
              let s = stop(d) + 7 + r() * (bike ? 110 : 26);
              s < span(d) - stop(d) - 5;
              s += bike ? 100 : 17 + r() * 30
            ) {
              this.spawn(i, j, d, l, s, r)
            }
          }
        }
      }
    this.loaded = next
    let n = 0
    for (const car of this.vehicles) {
      if (!next.has(key(car.i, car.j))) {
        this.pool.push(car)
        continue
      }
      this.vehicles[n++] = car
    }
    this.vehicles.length = n
  }

  update(dt: number, time: number, eye: T.Vector3) {
    this.stream(eye, time)
    const { vehicles, tails, audioSources } = this
    // Admit traffic just outside the draw radius, including while the viewer
    // stays still for minutes. A saturated inbound lane blocks new arrivals.
    for (const inlet of this.inlets) {
      if (time < inlet.next || vehicles.length > 1560) continue
      const { i, j, d, l, r } = inlet
      inlet.next = time + (l === 2 ? 14 : 3.65) + r() * 6
      const last = tails.get(bucket(i, j, d, l))
      if (!last || last.s > 29) this.spawn(i, j, d, l, 1, r)
    }
    audioSources.length = 0
    tails.clear()
    vehicles.sort((a, b) => b.s - a.s)
    for (const car of vehicles) {
      car.following = tails.get(car.segment) ?? null
      tails.set(car.segment, car)
    }
    let live = 0
    for (const c of vehicles) {
      const d = c.dir,
        lane = laneWidth(d, c.lane)
      const i = c.i + dx[d],
        j = c.j + dz[d],
        remaining = span(d) - c.s
      const next = c.turn ? (d + 3) % 4 : d,
        nextLane = c.turn ? (next % 2 === 1 ? 0 : 1) : c.lane
      const nextSegment = bucket(i, j, next, nextLane),
        exit = tails.get(nextSegment)
      const lead = c.following || exit
      let gap = lead ? lead.s + (c.following ? 0 : span(d)) - c.s - (lead.length + c.length) * 0.5 : 999
      const stopLine = remaining - stop(d) - c.length * 0.5
      const p = phase(i, j, time),
        state = light(p, d % 2 === 0)
      const canStop = stopLine > (c.speed * c.speed) / 11
      const red = state === 0 || (state === 1 && canStop)
      const crosswalkBusy = c.turn && (d % 2 === 0 ? p < 12 : p >= 32 && p < 47)
      const blocked = exit && exit.s < stop(next) + c.length + exit.length * 0.5
      const hold = stopLine > -0.1 && c.curve === 0 && junction(i, j) && (red || blocked || crosswalkBusy)
      if (hold) gap = Math.min(gap, stopLine + 1.25)
      if (eye.y < 3.1 && c.dist2 < 35 ** 2) {
        const ex = eye.x - c.position.x,
          ez = eye.z - c.position.z
        const sin = Math.sin(c.heading),
          cos = Math.cos(c.heading)
        const ahead = ex * sin + ez * cos
        if (ahead > 0 && Math.abs(ex * cos - ez * sin) < 1.94) gap = Math.min(gap, ahead - c.length * 0.5)
      }
      const safe = Math.sqrt(Math.max(0, gap - 1.3) * 7.5)
      const leadSpeed = lead && gap < 19 && !hold ? lead.speed + Math.max(0, gap - 3) * 0.56 : 99
      const wanted = Math.min(safe, leadSpeed, c.turn && stopLine < 10 ? 5.85 : c.target)
      c.braking = c.speed > wanted + 0.16 || wanted < 0.35
      c.speed = Math.min(c.speed + dt * 2.82, Math.max(wanted, c.speed - dt * 5.25))
      const distance = Math.min(c.speed * dt, Math.max(0, gap - 0.84))
      c.horn = false
      if (c.dist2 < 135 ** 2 && c.speed < 0.5 && c.following && time > c.hornTime) {
        if (c.hornTime >= 0 && time - c.hornTime < 0.4) c.horn = true
        c.hornTime = time + 6.5 + c.seed * 17
      }
      c.spin += distance / 0.34
      if (c.turn && (remaining <= stop(d) || c.curve > 0)) {
        // Quadratic Bezier tangent to both right-hand lanes around the curb.
        const to = laneWidth(next, nextLane)
        const w = stop(d) - to,
          h = stop(next) - lane
        const u = c.curve
        c.curve = Math.min(1, u + distance / (2 * Math.hypot(w * (1 - u), h * u)))
        const t = c.curve
        const a = lane + h * t * t,
          b = to + w * (1 - t) * (1 - t)
        c.position.set(i * A - dz[d] * a - dx[d] * b, 0.024, j * B + dx[d] * a - dz[d] * b)
        c.heading = dirAngle * d - Math.atan2(t * h, (1 - t) * w)
        c.s = span(d) - stop(d) + t * stop(d)
      } else {
        c.s += distance
        c.position.set(c.i * A - dz[d] * lane + dx[d] * c.s, 0.024, c.j * B + dx[d] * lane + dz[d] * c.s)
        c.heading = dirAngle * d
      }
      if (c.s >= span(d)) {
        if (!this.loaded.has(key(i, j)) || !this.roads.has(key(i + dx[next], j + dz[next]))) {
          this.pool.push(c)
          continue
        }
        c.s = c.turn ? stop(next) : c.s - span(d)
        c.dir = next
        c.i = i
        c.j = j
        c.lane = nextLane
        c.segment = nextSegment
        c.curve = 0
        c.seed = (c.seed * 7.434 + 0.233) % 1
        c.turn = rightTurn(i, j, next, c.kind !== 'bike' && (next % 2 === 1 || nextLane === 1) && c.seed < 0.21)
      }
      c.velocity.set(Math.sin(c.heading) * c.speed, 0, Math.cos(c.heading) * c.speed)
      c.dist2 = c.position.distanceToSquared(eye)
      if (c.dist2 < 267 ** 2) {
        let k = audioSources.length
        while (k > 0 && audioSources[k - 1].dist2 > c.dist2) k--
        if (k < 12) {
          audioSources.splice(k, 0, c)
          if (audioSources.length > 12) audioSources.pop()
        }
      }
      vehicles[live++] = c
    }
    vehicles.length = live
  }
}
