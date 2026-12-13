import { Vector3, MathUtils } from 'three'
import { overlook, spawn } from '../world/plan.ts'
import type { World } from '../physics'
const { smoothstep, lerp } = MathUtils
export const takeoff = 1.49,
  catchAt = 8,
  release = 9.68,
  landing = 11.17,
  end = 11.94
export const edge = overlook.z - overlook.depth / 2
export const deck = overlook.deck + overlook.mast

// Time-remap the leap so the inverted skyline hangs on a beat. The descent
// itself is a parabola under the same 19 m/s² gravity as the game.
function fallClock(t: number) {
  const u = Math.max(0, t - takeoff)
  const ramp = Math.max(0, u - 4) / (catchAt - takeoff - 4)
  return u * 0.43 + smoothstep(ramp, 0, 1) * (5 - 0.43 * (catchAt - takeoff))
}
function fall(t: number, p: Vector3) {
  const s = fallClock(t)
  const launch = smoothstep(t, takeoff - 0.22, takeoff)
  return p.set(0, deck + 0.421 + 0.55 * launch + 6 * s - 9.5 * s * s, edge + 0.49 - launch * 0.21 - 8 * s)
}
export class Flight {
  readonly anchor: Vector3
  private radial: Vector3
  private angle: number
  private length: number
  private exit = new Vector3()
  constructor(world: World) {
    // Pick the actual inward face of the east tower, including its setback.
    const hit = world.raycast(new Vector3(0, 178, 109), new Vector3(60, 178, 109))
    if (!hit) throw new Error('Missing east tower at the bridge')
    this.anchor = hit.point
    const relative = fall(catchAt, new Vector3()).sub(this.anchor)
    this.length = relative.length()
    this.angle = Math.asin(relative.z / this.length)
    relative.z = 0
    this.radial = relative.normalize()
    this.arc(release, this.exit)
  }
  private arc(t: number, p: Vector3) {
    // Fixed paid-out length. Angular speed peaks as the line passes vertical.
    const f = (t - catchAt) / (release - catchAt)
    const theta = lerp(this.angle, -0.57, f - 0.029 * Math.sin(2 * Math.PI * f))
    p.copy(this.anchor).addScaledVector(this.radial, this.length * Math.cos(theta))
    p.z += this.length * Math.sin(theta)
    return p
  }
  at(t: number, p: Vector3) {
    if (t < catchAt) return fall(t, p)
    if (t < release) return this.arc(t, p)
    const u = MathUtils.clamp((t - release) / (landing - release), 0, 1)
    const absorb = smoothstep(t, landing - 0.12, landing + 0.03) - smoothstep(t, landing + 0.06, end - 0.09)
    const y = lerp(this.exit.y, spawn.y - 0.73, u) + u * (1 - u) * (28 + 27 * u)
    return p.set(
      lerp(this.exit.x, spawn.x, smoothstep(u, 0, 1)),
      y - 0.55 * absorb,
      lerp(this.exit.z, spawn.z, u + 0.19 * u * u * (1 - u)),
    )
  }
}
