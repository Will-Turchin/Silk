import { MathUtils, Vector3, type Ray } from 'three'
import { defaults, STEP, type Controls, type PlayerEvent } from './settings.ts'
import { type Side, Targeting } from './target.ts'
import { Web } from './web.ts'
import { World, type Solid } from './world.ts'

export class Player {
  readonly position = new Vector3()
  readonly velocity = new Vector3()
  readonly world: World
  readonly tuning = { ...defaults }
  readonly events: PlayerEvent[] = []
  readonly webs: [Web | null, Web | null] = [null, null]
  grounded = false
  assistMisses = true
  // Last rendered camera, including interpolation, banking and shake.
  sight?: Ray
  private readonly targets: Targeting
  private readonly before = new Vector3()
  private readonly render = new Vector3()
  private readonly direction = new Vector3()
  private readonly force = new Vector3()
  private readonly predicted = new Vector3()
  private readonly retry = [0, 0]
  private readonly boost = [0, 0]
  private clock = 0
  private coyote = 0
  private jumpHeld = false
  private jumpBuffer = 0
  private hitCooldown = 0
  private stepOffset = 0

  constructor(solids: Solid[]) {
    this.world = new World(solids)
    this.targets = new Targeting(this.world)
  }

  warp(eye: Vector3, velocity?: Vector3) {
    this.sight = undefined
    this.position.copy(eye)
    this.before.copy(eye)
    this.render.copy(eye)
    if (velocity) this.velocity.copy(velocity)
    else this.velocity.set(0, 0, 0)
    this.webs.fill(null)
    this.retry.fill(0)
    this.boost.fill(0)
    this.grounded = false
    this.jumpHeld = false
    this.stepOffset = 0
    this.clock = this.coyote = this.jumpBuffer = this.hitCooldown = this.events.length = 0
  }

  rescue() {
    const position = this.world.roof(this.position)
    this.warp(position)
    return position
  }

  direct(look: Vector3) {
    return this.targets.direct(this.position, this.sight?.direction ?? look, this.sight?.origin)
  }

  private target(look: Vector3, side: Side, direct = this.direct(look)) {
    if (!this.assistMisses) return direct
    return this.targets.find(
      this.position,
      this.velocity,
      this.sight?.direction ?? look,
      side,
      this.tuning.assist,
      this.webs[side === -1 ? 1 : 0]?.anchor,
      direct,
    )
  }

  preview(look: Vector3, side: Side, direct = this.direct(look)) {
    return this.webs[side === -1 ? 0 : 1]?.anchor ?? this.target(look, side, direct)?.point ?? null
  }

  private signal(kind: PlayerEvent['kind'], material: string, speed: number, point = this.position, side: Side = -1) {
    this.events.push({ kind, material, speed, point: point.clone(), side })
  }

  private release(i: number) {
    const web = this.webs[i]
    if (web) {
      this.signal('release', web.material, this.velocity.length(), web.anchor, i ? 1 : -1)
      this.webs[i] = null
    }
    this.retry[i] = 0
    this.boost[i] = 0
  }

  releaseAll() {
    this.release(0)
    this.release(1)
  }

  private handle(i: number, held: boolean, look: Vector3) {
    if (!held) return this.release(i)
    if (this.webs[i]) return
    const direct = this.direct(look)
    if (!direct && this.retry[i] > 0) return
    const side = i === 0 ? -1 : 1
    const hit = this.target(look, side, direct)
    if (!hit) {
      this.retry[i] = 0.075
      return
    }
    this.webs[i] = new Web(this.position, hit.point, hit.solid.material)
    this.signal('attach', hit.solid.material, this.velocity.length(), hit.point, side)
  }

  private move(input: Controls) {
    const { position: p, velocity: v, tuning: t, direction: d, force: a } = this
    const { forward, right, look, dive } = input
    const webbed = this.webs[0] || this.webs[1]
    const speed = v.length()
    const lateral = Math.hypot(v.x, v.z)
    d.set(look.x * forward - look.z * right, 0, look.z * forward + look.x * right).normalize()
    this.coyote = this.grounded ? 0.105 : Math.max(0, this.coyote - STEP)
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.coyote = this.jumpBuffer = 0
      this.grounded = false
      v.y = 11.5
      if (d.lengthSq()) v.addScaledVector(d, 4)
      this.signal('jump', '', v.length())
    }
    this.jumpBuffer -= STEP
    if (this.grounded && !webbed) {
      // Acceleration-limited running, including recovery after fast landings.
      const walk = 9.8
      const dx = d.x * walk - v.x,
        dz = d.z * walk - v.z
      const k = Math.min(1, ((39 + Math.max(0, lateral - walk) * 0.7) * STEP) / Math.max(1e-8, Math.hypot(dx, dz)))
      v.x += dx * k
      v.z += dz * k
    }
    a.set(0, -t.gravity * (dive ? 1.72 : 1), 0)
    // Integrate quadratic drag analytically for constant direction, including
    // very fast dives. The drag alone can never reverse the velocity.
    v.multiplyScalar(1 / (1 + speed * t.drag * (dive ? 0.46 : 1) * STEP))
    if (!this.grounded || webbed) {
      const wish = d.lengthSq()
      if (wish) {
        const along = v.dot(d) / Math.max(0.01, lateral)
        a.addScaledVector(d, t.acceleration * (1 - 0.8 * MathUtils.smoothstep(speed, 53, 98)))
        // Add only a perpendicular turn component, so steering on its own
        // changes direction without creating sustained propulsive power.
        if (lateral > 1) {
          const steer =
            t.steering *
            Math.min(lateral * 2.6, (webbed ? 44 : 23) / Math.max(0.24, Math.sqrt(Math.max(0, 1 - along * along))))
          a.x += (d.x - (v.x * along) / lateral) * steer
          a.z += (d.z - (v.z * along) / lateral) * steer
        }
      }
      if (webbed) {
        if (input.jump && !dive) {
          // A brief, powered pull-up. Holding jump cannot hover indefinitely.
          if (this.webs.some((w, i) => w && this.boost[i] < 0.62)) a.y += 28
          for (let i = 0; i < 2; i++) if (this.webs[i]) this.boost[i] += STEP
        }
        // Lean against part of the transverse load when the player's wish
        // is aligned with travel. Releasing the movement keys restores the
        // unassisted pendulum, allowing deep turns around a side anchor.
        if (wish && t.assist > 0 && lateral > 8) {
          const alignment = MathUtils.smoothstep(v.dot(d) / lateral, 0.65, 1)
          let sideLoad = 0
          for (const w of this.webs)
            if (w) {
              const arm = (w.pivot.x - p.x) * d.z - (w.pivot.z - p.z) * d.x
              sideLoad += (arm * w.tension) / Math.max(1, w.pivot.distanceTo(p))
            }
          const lean = MathUtils.clamp(sideLoad * 0.65, -28, 28) * alignment * t.assist
          a.x -= lean * d.z
          a.z += lean * d.x
        }
      }
      // A player aligned with an open avenue can clip the next corner by
      // centimetres after release. Probe the actual face and lean toward its
      // nearest clear edge, only where a small correction will suffice.
      if (t.assist > 0 && lateral > 8 && (webbed || wish)) {
        const hit = this.world.raycast(p, this.predicted.copy(p).addScaledVector(v, 0.72))
        if (hit && hit.normal.y === 0) {
          const into = -hit.normal.dot(v)
          const time = Math.max(0.06, (hit.distance - 0.7) / speed)
          if (into / lateral < 0.8 && into > 0) {
            a.addScaledVector(hit.normal, Math.min(55, (into / time) * 1.5) * t.assist)
          } else if (wish && v.dot(d) / lateral > 0.91 && lateral > 20) {
            const axis = hit.normal.x === 0 ? 'x' : 'z'
            const low = hit.solid.min[axis] - hit.point[axis] - 1.4
            const high = hit.solid.max[axis] - hit.point[axis] + 1.4
            const offset = Math.abs(low) < Math.abs(high) ? low : high
            if (Math.abs(offset) < 8) {
              a[axis] += MathUtils.clamp((4 * offset) / (time * time), -34, 34) * t.assist
            }
          }
        }
      }
    }
    v.addScaledVector(a, STEP * 0.5)
  }

  private step(input: Controls) {
    const { position: p, velocity: v, webs, tuning } = this
    this.before.copy(p)
    this.move(input)
    this.hitCooldown -= STEP
    for (let i = 0; i < 2; i++) {
      this.retry[i] -= STEP
      const web = webs[i]
      if (!web) continue
      if (!web.route(this.world, p)) {
        this.release(i)
        this.retry[i] = 0.1
        continue
      }
      web.wind(p, v, tuning, STEP, input.retract, input.jump && this.boost[i] < 0.62)
      web.pull(p, v, tuning, STEP * 0.5)
    }
    const c = this.world.move(p, v, STEP, this.grounded)
    this.stepOffset *= Math.exp(-11 * STEP)
    if (this.grounded && c.grounded && p.y > this.before.y + 0.05) {
      this.stepOffset += p.y - this.before.y
    }
    if (!this.grounded && c.grounded && c.floorSpeed > 2.6) this.signal('land', c.floor, c.floorSpeed)
    if (c.wallSpeed > 2.8 && this.hitCooldown <= 0) {
      this.signal('hit', c.wall, c.wallSpeed)
      this.hitCooldown = 0.16
    }
    this.grounded = c.grounded
    v.addScaledVector(this.force, STEP * 0.5)
    for (let i = 1; i >= 0; i--) {
      const web = webs[i]
      if (!web) continue
      web.pull(p, v, tuning, STEP * 0.5)
      if (!web.taut && web.tension > 14) {
        this.signal('taut', web.material, v.length(), web.pivot, i ? 1 : -1)
        web.taut = true
      } else if (web.tension === 0 && web.freeLength - p.distanceTo(web.pivot) > 0.7) {
        web.taut = false
      }
    }
    if (this.grounded && v.y < 0) v.y = 0
  }

  /** Supply elapsed seconds once per animation frame. Input edges are
   * acknowledged even on a high-refresh frame shorter than a physics tick. */
  advance(seconds: number, input: Controls) {
    this.events.length = 0
    if (input.jump && !this.jumpHeld) this.jumpBuffer = 0.13
    this.jumpHeld = input.jump
    this.handle(0, input.leftWeb, input.look)
    this.handle(1, input.rightWeb, input.look)
    this.clock += MathUtils.clamp(seconds, 0, 0.25)
    while (this.clock + 1e-10 >= STEP) {
      this.step(input)
      this.clock -= STEP
    }
    const alpha = Math.max(0, this.clock / STEP)
    this.render.lerpVectors(this.before, this.position, alpha)
    if (this.stepOffset > 0.0001) {
      this.render.y -= Math.max(0, this.stepOffset - Math.max(0, this.position.y - this.before.y) * (1 - alpha))
    }
    return this.render
  }
}
