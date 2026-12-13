import * as T from 'three'
import type { Player } from '../physics'
import type { Input } from '../input'
import { config } from '../ui/config'

const { clamp, damp, smoothstep } = T.MathUtils
export class Eyes {
  camera = new T.PerspectiveCamera(70, innerWidth / innerHeight, 0.055, 3800)
  private prev = new T.Vector3()
  private right = new T.Vector3()
  private lag = new T.Vector3()
  private dv = new T.Vector3()
  private roll = 0
  private spring = 0
  private fov = 0
  private gait = 0
  private drift = 0
  private drop = 0
  blur = 0

  update(dt: number, t: number, player: Player, p: T.Vector3, input: Input) {
    const { camera } = this,
      v = player.velocity,
      speed = v.length(),
      eff = +!config.reduced
    const dive = +(!player.grounded && input.controls.dive)
    const tension = Math.max(...player.webs.map((w) => w?.tension ?? 0))
    const load = clamp(tension / 130, 0, 1)
    const fast = smoothstep(speed, 7, 88)
    this.right.set(Math.cos(input.yaw), 0, -Math.sin(input.yaw))
    this.dv.subVectors(v, this.prev).divideScalar(Math.max(0.006, dt))
    this.prev.copy(v)
    const side = clamp(-this.dv.dot(this.right) * 0.0017, -0.109, 0.109)
    this.roll = damp(this.roll, side, 5, dt)
    this.spring = damp(this.spring, clamp((this.dv.y + 9) * 0.0006, -0.028, 0.05), 6, dt)
    this.lag.lerp(this.dv.multiplyScalar(-0.001).clampLength(0, 0.115), 1 - Math.exp(-dt * 6))
    this.gait += speed * dt * 1.63
    this.drift = damp(this.drift, player.grounded ? Math.min(speed / 7, 1) : 0, 8, dt)
    this.drop = damp(this.drop, dive, 5, dt)
    this.fov = damp(this.fov, fast * 15 + this.drop * 5 - load * 1.1, 4, dt)
    const n = load * config.shake
    const tremor = n * (Math.sin(t * 43) + Math.sin(t * 57)) * 0.0021
    const heave = this.drift * 0.029 * Math.sin(this.gait) + 0.008 * Math.cos(t * 2.17)
    camera.position.copy(p).addScaledVector(this.lag, eff)
    camera.position.y += eff * (heave - this.spring + tremor)
    camera.rotation.set(
      input.pitch + eff * (tremor - this.spring * 0.34),
      input.yaw + eff * 0.0016 * n * Math.sin(t * 62),
      eff * config.roll * (this.roll + 0.009 * this.drift * Math.cos(this.gait * 0.5)),
      'YXZ',
    )
    camera.fov = config.fov + this.fov * eff * config.fovBoost
    camera.updateProjectionMatrix()
    this.blur = eff * config.blur * fast
  }
}
