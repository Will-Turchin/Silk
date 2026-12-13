import { Vector3, MathUtils } from 'three'
import { blockedBy, type Solid, type World } from './world.ts'
import type { Tuning } from './settings.ts'

/** Route round a box edge. Unfold the two incident planes into one plane;
 * the straight-line crossing splits the edge coordinate in proportion to
 * the two perpendicular distances. Select the shortest visible detour. */
function bend(p: Vector3, target: Vector3, box: Solid) {
  let best = Infinity,
    chosen: Vector3 | null = null
  const edge = new Vector3()
  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3,
      j = (k + 2) % 3
    for (let corner = 0; corner < 4; corner++) {
      const u = corner & 1 ? box.max.getComponent(i) + 0.012 : box.min.getComponent(i) - 0.012
      const v = corner & 2 ? box.max.getComponent(j) + 0.012 : box.min.getComponent(j) - 0.012
      const dp = Math.hypot(u - p.getComponent(i), v - p.getComponent(j))
      const dt = Math.hypot(u - target.getComponent(i), v - target.getComponent(j))
      const t = MathUtils.lerp(p.getComponent(k), target.getComponent(k), dp / Math.max(1e-8, dp + dt))
      edge
        .setComponent(i, u)
        .setComponent(j, v)
        .setComponent(k, MathUtils.clamp(t, box.min.getComponent(k) - 0.012, box.max.getComponent(k) + 0.012))
      if (edge.y < 0.2 || edge.distanceToSquared(p) < 0.00001 || blockedBy(p, edge, box)) continue
      const cost = p.distanceTo(edge) + target.distanceTo(edge) + (blockedBy(edge, target, box) ? 5000 : 0)
      if (cost < best) {
        chosen = edge.clone()
        best = cost
      }
    }
  }
  return chosen
}

/** A paid-out length along an ordered polyline from the body to the anchor.
 * Elasticity applies only to positive extension. Negative radial velocity
 * can unload the line, but can never produce an outward push. */
export class Web {
  readonly points: Vector3[]
  length: number
  tension = 0
  age = 0
  taut = false
  private tail = 0
  private reelSpeed = 0
  private drive = 0
  private readonly radial = new Vector3()

  constructor(
    p: Vector3,
    readonly anchor: Vector3,
    readonly material: string,
  ) {
    this.points = [anchor]
    this.length = p.distanceTo(anchor)
  }

  get pivot() {
    return this.points[0]
  }
  get freeLength() {
    return this.length - this.tail
  }

  route(world: World, p: Vector3) {
    while (this.points.length > 1) {
      const target = this.points[1]
      const hit = world.raycast(p, target)
      if (hit && hit.point.distanceToSquared(target) > 0.000001) break
      this.tail -= target.distanceTo(this.pivot)
      this.points.shift()
    }
    for (let edge = 0; edge < this.points.length; ) {
      const a = edge === 0 ? p : this.points[edge - 1]
      const b = this.points[edge]
      const hit = world.raycast(a, b)
      if (!hit || hit.point.distanceToSquared(b) < 0.000001) {
        edge++
        continue
      }
      const corner = bend(a, b, hit.solid)
      if (this.points.length >= 6 || !corner || corner.distanceToSquared(b) < 0.00001) return false
      // Never teleport the body or inject a large impulse for a topology
      // change. Compensate only for excess route length at the instant of wrap.
      const tail = corner.distanceTo(b)
      const detour = a.distanceTo(corner) + tail - a.distanceTo(b)
      this.length += Math.max(0, detour - 0.02)
      this.tail += edge === 0 ? tail : detour
      this.points.splice(edge, 0, corner)
    }
    return true
  }

  wind(p: Vector3, v: Vector3, tuning: Tuning, dt: number, retract: boolean, lift: boolean) {
    this.age += dt
    const distance = p.distanceTo(this.pivot)
    const slack = this.freeLength - distance
    const excess = this.freeLength - this.pivot.y + 8
    const assist = MathUtils.clamp(tuning.assist, 0, 1.5)
    // Follow inward motion like a ratchet; slack is only taken up while
    // approaching a fresh anchor, not throughout the return arc.
    const takeUp = this.age < 1.35 ? Math.min(55, Math.max(0, slack - 0.2) / dt) * Math.min(1, assist) : 0
    // Gradually shorten a line whose lowest point would intersect the street.
    // A catch from rest should also pull the player off the ground.
    const clearance = MathUtils.clamp(excess * 1.7, 0, 15) * assist
    const launch = this.age < 0.7 && v.lengthSq() < 14 * 14 ? 8 * assist : 0
    const powered = retract ? tuning.retraction : lift ? 8 : 0
    const target = Math.max(clearance, launch, powered)
    this.reelSpeed += MathUtils.clamp(target - this.reelSpeed, -65 * dt, 45 * dt)
    const rate = Math.max(this.reelSpeed, takeUp)
    // Stall the winch against an obstruction. Never store arbitrarily large
    // spring energy while hauling against a wall or against a second line.
    const stall = 0.75 * MathUtils.clamp(tuning.elasticity, 0.25, 5)
    const amount = Math.max(0, Math.min(rate * dt, this.freeLength - 2.8, slack + stall))
    this.drive = Math.min(this.reelSpeed, amount / dt)
    this.length -= amount
  }

  /** Velocity-Verlet half kick. Only the radial component is modified. */
  pull(p: Vector3, v: Vector3, tuning: Tuning, dt: number) {
    const n = this.radial.subVectors(p, this.pivot)
    const r = n.length(),
      stretch = r - this.freeLength
    if (r < 1e-5 || stretch < 0) {
      this.tension = 0
      return
    }
    n.multiplyScalar(1 / r)
    const k = 440 / MathUtils.clamp(tuning.elasticity, 0.25, 5)
    const drag = 1.48 * Math.sqrt(k) * MathUtils.clamp(tuning.damping, 0, 2.5)
    this.tension = Math.max(0, k * stretch + drag * (v.dot(n) + this.drive))
    v.addScaledVector(n, -this.tension * dt)
  }
}
