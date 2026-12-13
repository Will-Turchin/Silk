import * as T from 'three'
import { Hero } from '../body/hero'
import { SilkLine } from '../body/line'
import type { Player } from '../physics'
import { random } from '../world/plan'
import { config } from '../ui/config'
import { Flight, edge, deck, takeoff, catchAt, release, landing, end } from './flight'

const { smoothstep: ease, lerp } = T.MathUtils
const V = T.Vector3

function shards() {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([-0.55, -0.4, 0, 0.51, -0.05, 0.03, -0.21, 0.61, 0], 3))
  const mesh = new T.InstancedMesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide }), 96)
  const r = random(172)
  for (let i = 0; i < mesh.count; i++)
    mesh.setColorAt(
      i,
      new T.Color([0xb8faff, 0xf12855, 0x4975f1, 0x1a1748, 0xffffff][i % 5]).multiplyScalar(0.6 + r() * 2),
    )
  mesh.frustumCulled = false
  mesh.visible = false
  return mesh
}
export class Opening {
  hero: Hero
  time = 0
  flight: Flight
  private line: SilkLine
  private glass = shards()
  private debris = new T.Object3D()
  private target = new V()
  private socket = new V()
  private next = new V()
  constructor(
    scene: T.Scene,
    private camera: T.PerspectiveCamera,
    player: Player,
  ) {
    this.hero = new Hero(scene)
    this.line = new SilkLine(scene)
    scene.add(this.glass)
    this.flight = new Flight(player.world)
  }
  home(t: number) {
    if (config.reduced) t = 0
    const c = this.camera,
      h = this.hero
    h.root.visible = true
    h.root.position.set(0, deck + 0.421, edge + 0.49)
    h.root.rotation.set(0, -0.67, 0)
    h.pose(1, 0, 0, 0, t * 1.4, -0.18)
    c.position.set(0.45 + Math.sin(t * 0.19) * 0.09, deck + 1.19 + Math.sin(t * 0.24) * 0.045, edge - 1.72)
    c.lookAt(0, deck + 0.54, edge + 0.27)
    c.fov = 46 + 25 * (1 - ease(c.aspect, 0.86, 1.4))
    const offset = c.aspect > 1 ? 0.205 : 0.125
    c.setViewOffset(
      innerWidth,
      innerHeight,
      -innerWidth * offset,
      innerHeight * 0.19 * (1 - ease(c.aspect, 0.72, 1.05)),
      innerWidth,
      innerHeight,
    )
  }
  hide() {
    this.hero.root.visible = this.glass.visible = this.line.mesh.visible = false
    this.camera.clearViewOffset()
  }
  private burst(t: number) {
    const age = t - takeoff
    this.glass.visible = age >= 0 && age < 1.77
    if (!this.glass.visible) return
    const r = random(619)
    const piece = this.debris
    for (let i = 0; i < this.glass.count; i++) {
      const u = Math.sqrt(age) * 0.87 + age * 0.38
      piece.position.set(
        (r() - 0.5) * (0.76 + 5 * u),
        deck + 0.07 + u * (r() * 3.6 - 1) - age * age * 0.81,
        edge - u * (0.3 + 4.1 * r()),
      )
      piece.rotation.set(r() * 12 + age * 4, r() * 6 + age * 6, r() * 7 + age * 3)
      const size = (0.012 + 0.125 * r()) * (1 - ease(age, 0.91, 1.77))
      piece.scale.set(size, size * (0.3 + 2 * r()), size)
      piece.updateMatrix()
      this.glass.setMatrixAt(i, piece.matrix)
    }
    this.glass.instanceMatrix.needsUpdate = true
  }
  frame(dt: number, player: Player) {
    const t = (this.time += dt)
    const h = this.hero,
      c = this.camera,
      p = h.root.position
    this.flight.at(t, p)
    player.position.copy(p)
    player.velocity.subVectors(this.flight.at(t + 0.008, this.next), p).multiplyScalar(125)
    // Hold the drawn poses on twos without quantizing the dolly or the arc.
    const beat = Math.floor(t * 12) / 12
    const crouch =
      1 - ease(t, 1.24, takeoff) + ease(t, landing - 0.13, landing + 0.03) - ease(t, landing + 0.06, end - 0.09)
    const reach = ease(t, 7.29, 7.71) - ease(t, release, release + 0.43)
    const spread =
      ease(t, 1.46, 2.28) -
      0.78 * ease(t, 3.34, 4.36) +
      0.68 * ease(t, 5.55, 6.72) -
      0.62 * ease(t, 7.39, 7.99) +
      0.51 * ease(t, release, 10.31) -
      0.79 * ease(t, 10.45, landing)
    const tuck =
      ease(t, 1.49, 1.87) -
      0.83 * ease(t, 1.9, 2.71) +
      0.65 * ease(t, 5.71, 6.42) -
      0.67 * ease(t, 6.74, 7.72) +
      0.67 * ease(t, 8.28, 9.05) -
      0.82 * ease(t, 9.89, landing)
    const flip =
      1.52 * ease(t, 1.54, 2.53) +
      1.66 * ease(t, 3.05, 4.28) +
      2.46 * ease(t, 5.6, 7.46) +
      0.92 * ease(t, 7.77, 9.09) -
      0.28 * ease(t, 9.27, 10.89)
    const turn =
      -0.67 +
      0.62 * ease(t, 0.42, 1.39) -
      0.16 * ease(t, 2.7, 3.91) +
      0.64 * ease(t, 5.94, 7.34) -
      0.43 * ease(t, 8.07, 9.79)
    h.root.rotation.set(flip, turn, 0.24 * Math.sin(beat * 2) * ease(t, 1.4, 2.6) * (1 - ease(t, 10, 11)), 'YXZ')
    h.pose(
      crouch,
      spread,
      reach,
      tuck,
      beat * 3.7,
      -0.15 + 0.3 * ease(t, 0.41, 1.3) - 0.51 * reach - 0.54 * ease(t, 10.96, 11.76),
    )
    this.burst(t)
    const fired = t >= 7.74 && t < release
    h.sides[1].wrist.getWorldPosition(this.socket)
    this.line.update(
      dt,
      t,
      this.socket,
      fired
        ? { points: [this.flight.anchor], slack: 0.06 * (1 - ease(t, 7.76, 8)), tension: ease(t, 7.77, 8.04) }
        : null,
    )
    c.clearViewOffset()
    // Aim in world space, then roll around the optical axis.
    const shot = (x: number, y: number, z: number, aim: number, fov: number, roll = 0, offset = 0) => {
      c.position.set(x, y, z).add(p)
      this.target.copy(p)
      this.target.y += aim
      c.lookAt(this.target)
      c.rotateZ(roll)
      c.fov = fov
      c.setViewOffset(innerWidth, innerHeight, -innerWidth * offset, 0, innerWidth, innerHeight)
    }
    if (t < 1.06) {
      const eye = h.head.localToWorld(new V(0, 0.124, 0))
      c.position.copy(eye).add(this.target.set(0.35 - t * 0.23, 0.04, -0.58 + t * 0.23))
      c.lookAt(eye)
      c.fov = 38
    } else if (t < 2.19) {
      const q = ease(t, 1.1, 2.19)
      shot(-2.53 - 4.5 * q, 1.13 - 5.64 * q, -2.93 - 13.5 * q, 0.14 - 3.91 * q, 49 + q * 18, -0.19 - 0.12 * q, 0.06)
    } else if (t < 3.84) {
      const q = ease(t, 2.19, 3.84)
      shot(-0.09 + 0.52 * q, 2.51 + 2.91 * q, 0.68 - q * 0.14, 0, 64 + q * 10, -0.32 + q * 0.84, 0.17 - q * 0.12)
    } else if (t < 5.98) {
      const q = ease(t, 3.84, 5.98)
      shot(-0.05, -1.21 - q * 0.82, 6.5 + q * 3.9, 0, 65, Math.PI)
    } else if (t < 7.4) {
      const q = ease(t, 5.98, 7.4)
      shot(-1.51 + 0.8 * q, 2.66 - 2.04 * q, -4.2 + q * 3, 0.16, 64, -0.81 + 0.91 * q)
    } else if (t < 8.16) {
      const q = ease(t, 7.41, 8.16)
      shot(1.58 + q * 2.5, -0.26, -1.5 - q * 2.2, 0.32, 53 + q * 21, 0.24)
    } else if (t < 9.91) {
      const q = ease(t, 8.16, 9.91)
      shot(-6.1 + q * 4.2, 2.1 + q * 0.4, -2 + q * 6.65, 0.54, 67, -0.34 + 0.48 * q, -0.08)
    } else if (t < 10.88) {
      const q = ease(t, 9.91, 10.88)
      shot(1.48 - q * 0.99, 1.51, 4.15 - q * 0.94, 0, 64, -0.13 + 0.17 * q)
    } else {
      const q = ease(t, landing + 0.08, end)
      shot(2.14 - 1.77 * q, 0.93, -2.56 + 1.98 * q, 0.21 + 0.527 * q, 54 - q * 6, 0.07 * (1 - q))
    }
    if (c.aspect < 1) c.fov += 27 * (1 - c.aspect)
    c.updateProjectionMatrix()
    return t >= end
  }
}
