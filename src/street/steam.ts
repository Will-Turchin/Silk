import * as T from 'three'
import { A, B, Batch, Block, key, random, surface, avenue, transverse } from './model'

export class Steam {
  private clouds: Batch
  private vents: T.Vector2[] = []
  private count = 0
  constructor(scene: T.Scene) {
    const { ctx, texture } = surface(128, 128)
    const r = random(1087)
    for (let i = 0; i < 36; i++) {
      const x = 64 + r() * 68 - 34,
        y = 64 + r() * 68 - 34
      const g = ctx.createRadialGradient(x, y, 0, x, y, 29)
      g.addColorStop(0, '#e5ded316')
      g.addColorStop(1, '#fffdf100')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    }
    const mat = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      opacity: 0.184,
    })
    mat.forceSinglePass = true
    this.clouds = new Batch(scene, 'steam', new T.PlaneGeometry(1, 1), 430, mat, false, false)
  }
  begin() {
    this.count = 0
  }
  block({ i, j }: Block) {
    const r = random(key(i, j) + 4)
    if (r() < 0.52 || (!avenue(i, j) && !transverse(i, j))) return
    const vent = (this.vents[this.count] ??= new T.Vector2())
    if (!transverse(i, j) || (avenue(i, j) && r() > 0.54)) vent.set(i * A + 8.3, j * B + 69)
    else vent.set(i * A + 68, j * B + 2.7)
    this.count++
  }
  update(time: number, eye: T.Vector3) {
    this.clouds.begin()
    for (let i = 0; i < this.count; i++) {
      const { x, y: z } = this.vents[i]
      const a = Math.atan2(eye.x - x, eye.z - z)
      for (let k = 0; k < 16; k++) {
        const t = (k * 0.0625 + time * 0.359 + i * 0.36) % 1
        const size = 0.69 + 3.4 * t,
          fade = 1 - t * t
        const x1 = x + t * t * 2 + Math.sin(time * 1.14 + k) * t * 0.38
        const z1 = z - t * 1.36 + Math.cos(k + time) * 0.25
        this.clouds.at(x1, 0.279 + t * 3.8, z1, a, size * fade, size * 1.2 * fade, 1)
      }
    }
    this.clouds.end()
  }
}
