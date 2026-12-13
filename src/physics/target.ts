import { Vector3, MathUtils } from 'three'
import type { Hit, World } from './world.ts'

const { clamp } = MathUtils
export type Side = -1 | 1

type Candidate = { score: number; point: Vector3 }
const range = 205

/**
 * A valid aim hit always wins. Only score fallback anchors when looking
 * into empty space or past the useful range of the web.
 */
export class Targeting {
  private readonly pool: Candidate[] = []
  private readonly ranked: Candidate[] = []
  private readonly gaze = new Vector3()
  private readonly horizon = new Vector3()
  private readonly heading = new Vector3()
  private readonly lead = new Vector3()
  private readonly right = new Vector3()

  constructor(private readonly world: World) {}

  direct(p: Vector3, look: Vector3, origin = p): Hit | null {
    const end = this.lead.copy(look).normalize().multiplyScalar(range).add(origin)
    const hit = this.world.raycast(origin, end)
    if (!hit || p.distanceToSquared(hit.point) < 2.8 ** 2 || p.distanceToSquared(hit.point) > range ** 2 + 0.0001)
      return null
    // The rendered eye trails the body slightly. A corner may have passed
    // between the visible frame and this fixed step.
    if (origin !== p) {
      const obstruction = this.world.raycast(p, hit.point)
      if (obstruction && obstruction.point.distanceToSquared(hit.point) > 1e-6) return null
    }
    return hit
  }
  find(
    p: Vector3,
    velocity: Vector3,
    look: Vector3,
    side: Side,
    assist: number,
    other?: Vector3,
    direct = this.direct(p, look),
  ): Hit | null {
    if (direct) return direct
    const { ranked, pool, gaze, horizon, heading, lead, right } = this
    ranked.length = 0
    gaze.copy(look).normalize()
    horizon.set(gaze.x, 0, gaze.z)
    if (horizon.lengthSq() < 1e-8) horizon.set(0, 0, -1)
    horizon.normalize()
    right.set(-horizon.z * side, 0, horizon.x * side)
    const speed = Math.hypot(velocity.x, velocity.z)
    const aimWeight = clamp((gaze.y - 0.08) * 1.7, 0, 1)
    const weight = Math.min(0.33, speed / 145) * clamp(assist, 0, 1.35) * (1 - aimWeight)
    heading.copy(horizon).multiplyScalar(1 - weight)
    if (speed > 0.01) {
      heading.x += (velocity.x / speed) * weight
      heading.z += (velocity.z / speed) * weight
      heading.normalize()
    }
    const impactTime = (p.y - 1.7) / Math.max(1, -velocity.y)
    const urgency =
      MathUtils.smoothstep(-velocity.y, 10, 48) *
      (1 - MathUtils.smoothstep(impactTime, 0.1, 0.63)) *
      Math.min(1, Math.max(0, assist))
    const ahead = clamp(47 + speed * 0.66 + Math.max(0, -velocity.y) * 0.23, 33, 103) * (1 - 0.7 * urgency)
    // Lower launch points need steeper lines. A descending player needs a
    // shallower catch to convert more of the fall into horizontal velocity.
    const slope = clamp(
      0.78 - Math.max(0, -velocity.y) * 0.006 + 0.54 * Math.max(0, 1 - p.y / 48) + 0.6 * gaze.y + 1.35 * urgency,
      0.24,
      2.35,
    )
    const width = 18 * (1 - 0.8 * aimWeight)
    // A short line can turn fast forward travel into a half loop before
    // the player has a chance to release. Prefer a higher catch on the
    // same wall when there is little room ahead. Preserve deliberate turns.
    const cruising =
      MathUtils.smoothstep(velocity.dot(heading), 42, 74) * (1 - aimWeight) * clamp(assist, 0, 1) * (1 - urgency)
    const minLine = Math.min(148, speed * 1.32)
    lead.copy(p).addScaledVector(heading, ahead).addScaledVector(right, width)

    const add = (x: number, y: number, z: number) => {
      const dx = x - p.x,
        dy = y - p.y,
        dz = z - p.z
      const d2 = dx * dx + dz * dz,
        r2 = d2 + dy * dy
      if (r2 > range * range || r2 < 4 * 4 || y < 3) return
      const along = dx * heading.x + dz * heading.z
      const across = dx * right.x + dz * right.z
      const horizontal = Math.sqrt(d2),
        distance = Math.sqrt(r2)
      const cosine = (dx * gaze.x + dy * gaze.y + dz * gaze.z) / distance
      if (along < -0.25 * horizontal || dy < -Math.max(6, horizontal * 1.55)) return
      if (other && (x - other.x) ** 2 + (y - other.y) ** 2 + (z - other.z) ** 2 < 12) return
      const preference = Math.abs(across - width) * 1.15 + (across < -1 ? 32 : 0)
      const direction = 45 * (1 - along / Math.max(1, horizontal))
      // Compare the lowest point of the proposed arc with street level.
      const clearance = Math.max(0, 7 + distance - y)
      const drop = Math.max(0, 6 - dy)
      const error = Math.abs(dy - horizontal * slope)
      const proximity = Math.max(0, 16 - horizontal) * 2.6
      let score =
        preference +
        direction +
        0.68 * Math.abs(along - ahead) +
        0.55 * error +
        drop * 0.52 +
        clearance * (0.92 + 0.84 * assist) +
        proximity +
        cruising * Math.max(0, minLine - distance) * 1.8
      score = score * (1 - 0.59 * aimWeight) + (1 - cosine) * (12 + 75 * aimWeight)
      let c = pool[ranked.length]
      if (!c) pool.push((c = { point: new Vector3(), score: 0 }))
      c.point.set(x, y, z)
      c.score = score
      ranked.push(c)
    }

    for (const { min: a, max: b } of this.world.around(p, range)) {
      if (b.y <= 3 || a.y > p.y + range || b.y < p.y - range) continue
      const x = clamp(lead.x, a.x + (b.x - a.x) * 0.035, b.x - (b.x - a.x) * 0.035)
      const z = clamp(lead.z, a.z + (b.z - a.z) * 0.035, b.z - (b.z - a.z) * 0.035)
      const pad = Math.min(0.4, (b.y - a.y) * 0.18)
      if (p.x < a.x || p.x > b.x) {
        const faceX = p.x < a.x ? a.x : b.x
        const y = p.y + Math.max(28, Math.hypot(faceX - p.x, z - p.z) * slope)
        const pointY = clamp(y, a.y + pad, b.y - pad)
        add(faceX, pointY, z)
        if (cruising > 0 && Math.abs(p.z - z) < minLine && b.y > pointY + 1)
          add(faceX, Math.min(b.y - pad, p.y + minLine), z)
        if (assist > 0 && p.y < 95 && pointY < Math.hypot(faceX - p.x, z - p.z) + 10)
          add(faceX, pointY, clamp(p.z + (z - p.z) * 0.78, a.z + pad, b.z - pad))
      }
      if (p.z < a.z || p.z > b.z) {
        const faceZ = p.z < a.z ? a.z : b.z
        const y = p.y + Math.max(28, Math.hypot(x - p.x, faceZ - p.z) * slope)
        const pointY = clamp(y, a.y + pad, b.y - pad)
        add(x, pointY, faceZ)
        if (cruising > 0 && Math.abs(p.x - x) < minLine && b.y > pointY + 1)
          add(x, Math.min(b.y - pad, p.y + minLine), faceZ)
        if (assist > 0 && p.y < 95 && pointY < Math.hypot(faceZ - p.z, x - p.x) + 10)
          add(clamp(p.x + (x - p.x) * 0.78, a.x + pad, b.x - pad), pointY, faceZ)
      }
      if (p.y > b.y + 0.2) add(x, b.y, z)
      if (p.y < a.y && b.y - a.y < 5) add(x, a.y, z)
    }
    ranked.sort((a, b) => a.score - b.score)
    for (const c of ranked) {
      // Extend just beyond the intended attachment to include the endpoint
      // in the slab test even at far world coordinates.
      const end = this.lead.subVectors(c.point, p).multiplyScalar(1.00001).add(p)
      const hit = this.world.raycast(p, end)
      if (hit && c.point.distanceToSquared(hit.point) < 0.0001) return hit
    }
    return null
  }
}
