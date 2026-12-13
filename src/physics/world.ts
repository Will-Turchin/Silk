import { Vector3 } from 'three'

/** World units are metres. The player origin is the eyes, also used for targeting. */
export const EYE = 1.7
const RADIUS = 0.42,
  HEAD = 0.19,
  SKIN = 0.00005
const CELL = 48,
  STRIDE = 1_048_576

export type Solid = { min: Vector3; max: Vector3; material: string }
export type Hit = { solid: Solid; point: Vector3; normal: Vector3; distance: number }

// Slab test against an optionally expanded box. Write the entering plane to avoid
// allocating a hit record for every box in a spatial query. Grazing is not a hit.
type Plane = { x: number; y: number; z: number }
function intersect(p: Vector3, d: Vector3, box: Solid, n: Plane, radius = 0, feet = 0, head = 0) {
  let near = -Infinity,
    far = 1
  n.x = n.y = n.z = 0
  const { min, max } = box
  for (let i = 0; i < 3; i++) {
    const a = i === 0 ? p.x : i === 1 ? p.y : p.z
    const b = i === 0 ? d.x : i === 1 ? d.y : d.z
    const low = i === 0 ? min.x - radius : i === 1 ? min.y - head : min.z - radius
    const high = i === 0 ? max.x + radius : i === 1 ? max.y + feet : max.z + radius
    if (Math.abs(b) < 1e-11) {
      if (a <= low || a >= high) return Infinity
    } else {
      const t = ((b > 0 ? low : high) - a) / b
      if (t > near) {
        near = t
        n.x = i === 0 ? -Math.sign(b) : 0
        n.y = i === 1 ? -Math.sign(b) : 0
        n.z = i === 2 ? -Math.sign(b) : 0
      }
      far = Math.min(far, ((b > 0 ? high : low) - a) / b)
      if (near > far) return Infinity
    }
  }
  if (far < 0 || near < -1e-8 || near > 1 || near === -Infinity) return Infinity
  return Math.max(0, near)
}

const plane: Plane = { x: 0, y: 0, z: 0 }
const delta = new Vector3()
export function blockedBy(start: Vector3, end: Vector3, box: Solid) {
  delta.subVectors(end, start)
  return intersect(start, delta, box, plane) < 1 - 1e-6
}

type Entry = { box: Solid; stamp: number }
type Contact = { grounded: boolean; floorSpeed: number; wallSpeed: number; floor: string; wall: string }

/** Static XZ broadphase shared by targeting, line routing, movement and audio. */
export class World {
  /** Frame-local moving hulls support the body but can never become web anchors. */
  vehicles: readonly Solid[] = []
  private readonly grid = new Map<number, Entry[]>()
  private stamp = 0
  private readonly candidates: Solid[] = []
  private readonly nearby: Solid[] = []
  private readonly normal = new Vector3()
  private readonly contact: Contact = { grounded: false, floorSpeed: 0, wallSpeed: 0, floor: '', wall: '' }

  constructor(readonly solids: Solid[]) {
    for (const box of solids) {
      const entry = { box, stamp: 0 }
      for (let x = Math.floor(box.min.x / CELL); x <= Math.floor(box.max.x / CELL); x++) {
        for (let z = Math.floor(box.min.z / CELL); z <= Math.floor(box.max.z / CELL); z++) {
          const key = x * STRIDE + z
          let bucket = this.grid.get(key)
          if (!bucket) this.grid.set(key, (bucket = []))
          bucket.push(entry)
        }
      }
    }
  }

  private bounds(x0: number, x1: number, z0: number, z1: number, out: Solid[]) {
    out.length = 0
    const stamp = ++this.stamp
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) {
      for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) {
        const bucket = this.grid.get(x * STRIDE + z)
        if (!bucket) continue
        for (let i = 0; i < bucket.length; i++) {
          const entry = bucket[i]
          if (entry.stamp === stamp) continue
          entry.stamp = stamp
          const { min, max } = entry.box
          if (max.x >= x0 && min.x <= x1 && max.z >= z0 && min.z <= z1) out.push(entry.box)
        }
      }
    }
    return out
  }

  // Borrowed until the next around() call. raycast() uses a separate scratch buffer.
  around(p: Vector3, r: number) {
    return this.bounds(p.x - r, p.x + r, p.z - r, p.z + r, this.nearby)
  }

  raycast(start: Vector3, end: Vector3): Hit | null {
    const boxes = this.bounds(
      Math.min(start.x, end.x),
      Math.max(start.x, end.x),
      Math.min(start.z, end.z),
      Math.max(start.z, end.z),
      this.candidates,
    )
    let time = Infinity,
      solid: Solid | null = null
    let nx = 0,
      ny = 0,
      nz = 0
    delta.subVectors(end, start)
    for (let i = 0; i < boxes.length; i++) {
      const t = intersect(start, delta, boxes[i], plane)
      if (t < time) {
        time = t
        solid = boxes[i]
        nx = plane.x
        ny = plane.y
        nz = plane.z
      }
    }
    if (!solid) return null
    return {
      normal: new Vector3(nx, ny, nz),
      point: start.clone().addScaledVector(delta, time),
      solid,
      distance: delta.length() * time,
    }
  }

  /** Sweep the entire eye-relative hull; resolve up to six sequential contacts,
   * using the unconsumed portion of the timestep along each contact plane. */
  move(p: Vector3, velocity: Vector3, dt: number, walking = false) {
    const c = this.contact,
      n = this.normal
    c.grounded = false
    c.floor = 'asphalt'
    c.wall = ''
    c.wallSpeed = c.floorSpeed = 0
    if (p.y < EYE) p.y = EYE
    let remaining = dt
    for (let iteration = 0; iteration < 6 && remaining > 1e-10; iteration++) {
      delta.copy(velocity).multiplyScalar(remaining)
      const boxes = this.bounds(
        p.x - RADIUS + Math.min(delta.x, 0),
        p.x + RADIUS + Math.max(delta.x, 0),
        p.z - RADIUS + Math.min(delta.z, 0),
        p.z + RADIUS + Math.max(delta.z, 0),
        this.candidates,
      )
      if (p.y + Math.min(0, delta.y) < 5.15) for (const vehicle of this.vehicles) boxes.push(vehicle)
      let time = delta.y < 0 ? (EYE - p.y) / delta.y : Infinity
      let material = 'asphalt'
      let stepTop = 0
      n.set(0, 1, 0)
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i]
        const t = intersect(p, delta, box, plane, RADIUS, EYE, HEAD)
        if (t < time) {
          time = t
          n.set(plane.x, plane.y, plane.z)
          material = box.material
          stepTop = box.max.y + EYE
        }
      }
      if (time > 1) {
        p.add(delta)
        break
      }
      p.addScaledVector(delta, time)
      remaining *= 1 - time
      if (walking && n.y === 0 && stepTop > p.y && stepTop - p.y <= 0.28) {
        // A curb or the next tread of a bridge approach. Check headroom
        // before lifting the hull and resuming the unconsumed sweep.
        const clear = boxes.every(
          (s) =>
            s.max.y <= stepTop - EYE + SKIN ||
            s.min.y >= stepTop + HEAD ||
            s.min.x > p.x + RADIUS + SKIN ||
            s.max.x < p.x - RADIUS - SKIN ||
            s.min.z > p.z + RADIUS + SKIN ||
            s.max.z < p.z - RADIUS - SKIN,
        )
        if (clear) {
          p.y = stepTop + SKIN
          c.grounded = true
          continue
        }
      }
      p.addScaledVector(n, SKIN)
      const impact = Math.max(0, -velocity.dot(n))
      // A slight rebound on hard side contacts prevents friction-lock against a facade.
      velocity.addScaledVector(n, impact * (n.y === 0 && impact > 7 ? 1.075 : 1))
      if (n.y > 0) {
        c.grounded = true
        if (impact > c.floorSpeed) {
          c.floorSpeed = impact
          c.floor = material
        }
      } else if (impact > c.wallSpeed) {
        c.wallSpeed = impact
        c.wall = material
      }
    }
    return c
  }

  /** Find a real, unoccupied roof ledge near the player, even when under a canopy. */
  roof(p: Vector3) {
    let best = Infinity,
      target: Vector3 | null = null
    const q = new Vector3()
    for (const { min, max } of this.solids) {
      if (max.y < 8 || max.x - min.x < 6 || max.z - min.z < 6) continue
      const cx = (min.x + max.x) / 2,
        cz = (min.z + max.z) / 2
      for (let i = 0; i < 9; i++) {
        q.set(
          i % 3 === 0 ? min.x + 1.35 : i % 3 === 1 ? max.x - 1.35 : cx,
          max.y + EYE,
          i < 3 ? min.z + 1.35 : i < 6 ? max.z - 1.35 : cz,
        )
        const score =
          Math.hypot(q.x - p.x, q.z - p.z) +
          Math.abs(q.y - p.y) * 0.11 +
          Math.max(0, 90 - q.y) * 0.85 +
          (i === 8 ? 22 : 0)
        if (score >= best) continue
        const occupied = this.around(q, RADIUS + 0.25).some((s) => s.max.y > q.y - EYE + 0.001 && s.min.y < q.y + 2)
        if (!occupied) {
          best = score
          target = q.clone()
        }
      }
    }
    return target ?? new Vector3(p.x, EYE, p.z)
  }
}
