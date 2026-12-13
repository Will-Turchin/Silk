import * as T from 'three'
import { AX, AZ, plan, type Mass } from './plan'
import { facade, shell } from './facade'
import type { Lighting } from '../render/light'
import { Batch, disposeGroup } from './batch'
import { details } from './architecture'
import { Harbor } from './harbor'
import { Park, insidePark } from './park'
import { district } from './district'
import { Transit } from './transit'
import { Air } from './air'
import type { Block } from './plan'

export class City {
  map = plan()
  chunks: { mesh: T.InstancedMesh; x: number; z: number }[] = []
  active = 0
  harbor: Harbor
  park: Park
  air: Air
  transit: Transit
  private cells = new Map<Block, { view: T.Group; near: boolean }>()
  private batch = new Batch()
  private last = new T.Vector3(Infinity, 0, 0)
  private pending = true
  private preset = 2
  set quality(value: number) {
    this.preset = value
    this.pending = true
  }
  constructor(
    public scene: T.Scene,
    public light: Lighting,
  ) {
    const groups = new Map<number, Mass[]>()
    const mat = facade(this.map.blocks, light)
    this.harbor = new Harbor(scene, light, this.map.blocks, this.map.solids, mat)
    this.park = new Park(scene, light, this.map.solids)
    district(scene, light, this.map.blocks, this.map.solids)
    this.transit = new Transit(scene, this.map)
    this.air = new Air(scene, this.map.blocks, light)
    const roads = new T.MeshStandardMaterial({ color: 0x56565a })
    const geometry = new T.BoxGeometry()
    const ground = new T.InstancedMesh(geometry, roads, this.map.blocks.length)
    ground.receiveShadow = true
    this.map.blocks.forEach((b, i) => {
      const gx = Math.floor(b.i / 2),
        gz = Math.floor(b.j / 4)
      const k = gx * 128 + gz
      if (!groups.has(k)) groups.set(k, [])
      for (const lot of b.lots) groups.get(k)!.push(...lot.tiers, ...lot.plant)
      ground.setMatrixAt(
        i,
        new T.Matrix4().makeScale(AX, 0.9, AZ).setPosition((b.i + 0.5) * AX, -0.68, (b.j + 0.5) * AZ),
      )
    })
    scene.add(ground)
    for (const masses of groups.values()) {
      if (!masses.length) continue
      const mesh = shell(masses, mat)
      this.chunks.push({ mesh, x: mesh.boundingSphere!.center.x, z: mesh.boundingSphere!.center.z })
      scene.add(mesh)
    }
  }
  isDetailed(block: Block) {
    return this.cells.get(block)?.near ?? false
  }
  update(eye: T.Vector3, v: T.Vector3) {
    this.transit.update(eye, this.light.uniforms.clockTime.value)
    this.air.update(eye, this.light.uniforms.clockTime.value)
    this.harbor.update(eye, this.light.uniforms.clockTime.value)
    this.park.update(eye)
    const traveled = this.last.distanceTo(eye)
    if (!this.pending && traveled < 15) return
    this.last.copy(eye)
    this.pending = false
    for (const c of this.chunks) {
      c.mesh.visible = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2 < 2600 ** 2
    }
    const q = this.preset
    const queue: { b: Block; near: boolean; d: number }[] = []
    for (const b of this.map.blocks) {
      if (insidePark(b)) continue
      const dx = (b.i + 0.5) * AX - eye.x,
        dz = (b.j + 0.5) * AZ - eye.z
      const d = Math.min(Math.hypot(dx, dz), Math.hypot(dx - v.x * 0.9, dz - v.z * 0.9) + 15)
      const c = this.cells.get(b)
      const radius = [340, 490, 640][q]
      if (d > radius + (c ? 76 : 0)) {
        if (c) {
          disposeGroup(c.view)
          this.cells.delete(b)
        }
        continue
      }
      const near = d < [161, 195, 235][q] + (c?.near ? 55 : 0)
      if (c && c.near === near) continue
      queue.push({ b, near, d })
    }
    queue.sort((a, b) => a.d - b.d)
    const budget = performance.now() + (traveled > 155 ? 5 : 1.8)
    for (const { b, near } of queue) {
      if (performance.now() > budget && !near) {
        this.pending = true
        break
      }
      const old = this.cells.get(b)
      if (old) disposeGroup(old.view)
      const view = new T.Group()
      this.batch.reset()
      details(this.batch, b, near)
      this.batch.finish(view)
      this.scene.add(view)
      this.cells.set(b, { view, near })
    }
    this.active = this.cells.size
  }
}
