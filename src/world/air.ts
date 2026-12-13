import * as T from 'three'
import { Batch } from './batch'
import { random, type Block } from './plan'
import type { Lighting } from '../render/light'

export function flightPath(p: T.Vector3, time: number) {
  const phase = (time + 6) % 68
  return p.set(960 - 37 * phase, 397 + Math.sin(time * 0.1) * 16, 320 - 15 * phase)
}
function helicopter() {
  const vehicle = new T.Group(),
    h = new Batch()
  const paint = 0xe3e1d9,
    glass = 0x1a3342,
    red = 0xd74723,
    black = 0x22232b
  h.put(0, 0, 0, 2.48, 2.23, 5.7, paint, 3)
  h.put(0, 0.14, 1.12, 2.51, 2, 3.98, glass, 3)
  h.put(0, -0.56, 1.55, 2.12, 0.65, 2.49, red, 3)
  h.put(0, 1, 0, 1.81, 0.81, 2.77, red, 3)
  h.put(0, 0.15, -4.45, 0.47, 0.55, 6.6, paint, 0, 0.039)
  h.put(0, 1.1, -7.59, 0.23, 2.5, 0.9, red, 0, -0.39)
  h.put(0, 0.7, -6.26, 3.37, 0.13, 0.51, paint)
  h.put(0, 1.61, 0, 0.15, 0.88, 0.15, black, 1)
  for (const s of [-1, 1]) {
    h.put(0.965 * s, -1.51, 0.38, 0.106, 0.13, 4.13, black)
    h.rod(0.55 * s, -0.47, 1.2, s, -1.5, 1.2, 0.093, black)
    h.rod(0.55 * s, -0.47, -0.88, s, -1.5, -0.88, 0.093, black)
    h.put(s * 1.11, 0.2, -0.82, 0.114, 1.13, 1.18, glass, 0, 0.02, s * 0.18)
    h.put(s * 0.87, 1.02, -1.28, 0.47, 0.39, 1.19, black, 1, Math.PI * 0.5)
  }
  h.finish(vehicle)
  const blade = new T.Mesh(new T.BoxGeometry(12, 0.067, 0.297), new T.MeshStandardMaterial({ color: black }))
  blade.position.y = 2.06
  const tail = new T.Mesh(new T.BoxGeometry(0.057, 1.88, 0.133), blade.material)
  tail.position.set(-0.25, 1.28, -7.72)
  const strobe = new T.Mesh(
    new T.SphereGeometry(0.15, 6, 4),
    new T.MeshBasicMaterial({ color: new T.Color(14, 0.12, 0) }),
  )
  strobe.position.set(0, 2.33, -8)
  vehicle.add(blade, tail, strobe)
  vehicle.rotation.y = Math.atan2(-37, -15)
  return { vehicle, blade, tail, strobe }
}
type Roost = { x: number; y: number; z: number; seed: number; flight: number }
const feather = [0x6e7379, 0xb0aca7, 0x4c4d56, 0x32333b]
export class Air {
  private craft = helicopter()
  private flock: T.InstancedMesh
  private roosts: Roost[] = []
  private matrix = new T.Matrix4()
  private color = new T.Color()
  private q = new T.Quaternion()
  private e = new T.Euler()
  private p = new T.Vector3()
  private size = new T.Vector3(1, 1, 1)
  private cloth: T.InstancedMesh
  private cables: T.InstancedMesh
  private frames: T.InstancedMesh
  private lamp: T.InstancedMesh
  private previous = new T.Vector3(Infinity, 0, 0)
  constructor(
    scene: T.Scene,
    private blocks: Block[],
    light: Lighting,
  ) {
    // Two swept wings flex about the small central body. The resting fold and
    // the flying profile use the same geometry and one per-instance parameter.
    const bird = new T.BufferGeometry()
    bird.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [
          0, 0.095, 0.22, -0.084, 0.04, 0.04, 0.084, 0.04, 0.04, 0, 0.027, -0.29, -0.19, 0.068, 0.05, -0.49, 0.02,
          -0.13, -0.185, 0.062, -0.121, 0.19, 0.068, 0.05, 0.49, 0.02, -0.13, 0.185, 0.062, -0.121, 0, 0.119, -0.02,
          0, 0.008, 0.015,
        ],
        3,
      ),
    )
    bird.setIndex([
      0, 1, 10, 0, 10, 2, 1, 3, 10, 10, 3, 2, 0, 11, 1, 0, 2, 11, 1, 11, 3, 2, 3, 11, 1, 4, 6, 4, 5, 6, 6, 3, 1, 2, 9,
      7, 9, 8, 7, 2, 3, 9,
    ])
    bird.computeVertexNormals()
    bird.setAttribute('flap', new T.InstancedBufferAttribute(new Float32Array(500), 1))
    const plumage = new T.MeshLambertMaterial({ side: T.DoubleSide })
    plumage.onBeforeCompile = (s) => {
      s.uniforms.airTime = light.uniforms.clockTime
      s.vertexShader =
        'uniform float airTime; attribute float flap;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      float outer=max(0.,abs(position.x)-.084);
      float a=flap<0.?-1.47:.94*sin(flap+airTime*32.);
      transformed.y+=outer*sin(a)*(flap<0.?-.07:1.);
      transformed.x-=sign(position.x)*outer*(1.-cos(a));
      if(flap<0.)transformed.z-=outer*.37;`,
        )
    }
    this.flock = new T.InstancedMesh(bird, plumage, 500)
    this.flock.castShadow = true
    const sheet = new T.MeshLambertMaterial({ side: T.DoubleSide })
    sheet.onBeforeCompile = (s) => {
      s.uniforms.airTime = light.uniforms.clockTime
      s.vertexShader =
        'uniform float airTime;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float k=1.-uv.y;
        float wind=sin(airTime*2.73+uv.x*4.+instanceMatrix[3].x+uv.y*3.4);
        transformed.z-=k*(.27+.17*wind+.043*sin(uv.x*25.+airTime*4.));
        transformed.x+=.145*k*wind;
        transformed.y+=k*(.071+.06*wind);`,
        )
    }
    this.cloth = new T.InstancedMesh(new T.PlaneGeometry(1, 1, 8, 5), sheet, 800)
    this.cables = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial({ color: 0x353534 }), 480)
    this.frames = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial({ color: 0x464449 }), 360)
    this.lamp = new T.InstancedMesh(
      new T.SphereGeometry(0.21, 7, 5),
      new T.MeshBasicMaterial({ color: new T.Color(5, 0.071, 0.008) }),
      400,
    )
    for (const m of [this.flock, this.cloth, this.cables, this.frames, this.lamp]) {
      m.frustumCulled = false
      m.count = 0
      scene.add(m)
    }
    scene.add(this.craft.vehicle)
    for (const b of blocks)
      for (const l of b.lots) {
        if (l.seed % 8 && l.landmark !== 'Launch') continue
        const cap = l.tiers.at(-1)!
        if (cap.w < 9) continue
        this.roosts.push({
          x: cap.x + cap.w * 0.32,
          y: l.h + 0.055,
          z: cap.z - cap.d * 0.36,
          seed: l.seed % 321,
          flight: -999,
        })
      }
  }
  private dress(eye: T.Vector3) {
    const { cloth, cables, frames, lamp, matrix, color } = this
    cloth.count = cables.count = frames.count = lamp.count = 0
    this.previous.copy(eye)
    for (const b of this.blocks)
      for (const l of b.lots) {
        const d = (l.x - eye.x) ** 2 + (l.z - eye.z) ** 2
        if (d > 520 ** 2) continue
        const r = random(l.seed)
        const cap = l.tiers.at(-1)!
        if (l.h > 162 && lamp.count < 400)
          lamp.setMatrixAt(lamp.count++, matrix.makeTranslation(cap.x, cap.y + cap.h + 0.37, cap.z))
        if (d > 235 ** 2 || !l.plant.length || cap.w < 10 || l.h > 84 || l.seed % 4 !== 0) continue
        const x = cap.x + cap.w * 0.07,
          y = l.h + 2.16,
          z = cap.z + cap.d * 0.325
        const w = Math.min(cap.w * 0.6, 9.5)
        if (cables.count > 476 || cloth.count > 790 || frames.count > 356) break
        for (const s of [-1, 1])
          frames.setMatrixAt(
            frames.count++,
            matrix.makeScale(0.075, 2.38, 0.075).setPosition(x + s * w * 0.5, l.h + 1.19, z),
          )
        cables.setMatrixAt(cables.count++, matrix.makeScale(w, 0.026, 0.026).setPosition(x, y, z))
        for (let u = -w * 0.45; u < w * 0.375; u += 1.12) {
          const height = 0.67 + r() * 0.73
          cloth.setMatrixAt(
            cloth.count,
            matrix.makeScale(0.7 + r() * 0.32, height, 1).setPosition(x + u, y - height * 0.49, z),
          )
          cloth.setColorAt(
            cloth.count++,
            color.set([0xfff8e4, 0xa14c36, 0x446578, 0xbacdd2, 0xccaf6d][Math.floor(5 * r())]),
          )
        }
      }
    for (const m of [cloth, cables, frames, lamp]) m.instanceMatrix.needsUpdate = true
    if (cloth.instanceColor) cloth.instanceColor.needsUpdate = true
  }
  update(eye: T.Vector3, time: number) {
    if (eye.distanceToSquared(this.previous) > 45 ** 2) this.dress(eye)
    const { blade, tail, vehicle, strobe } = this.craft
    flightPath(vehicle.position, time)
    vehicle.visible = vehicle.position.distanceToSquared(eye) < 910 ** 2
    blade.rotation.y = time * 39
    tail.rotation.x = time * 61
    strobe.visible = time % 0.93 < 0.16
    this.lamp.visible = time % 1.64 < 0.31
    const { matrix, flock, q, e, p, size, color } = this
    const attr = flock.geometry.getAttribute('flap')
    let n = 0
    for (const r of this.roosts) {
      const dist = (eye.x - r.x) ** 2 + (eye.z - r.z) ** 2 + (eye.y - r.y) ** 2
      if (dist > 230 ** 2) continue
      if (dist < 17 ** 2 && time - r.flight > 17) r.flight = time
      for (let k = 0; k < 6 && n < 500; k++) {
        const id = r.seed + k
        const t = Math.max(0, time - r.flight - k * 0.064)
        const airborne = t > 0 && t < 16
        const angle = id * 0.19 + r.seed
        let x = r.x + Math.sin(id * 33) * 2.7,
          y = r.y,
          z = r.z + Math.cos(id * 21) * 1.6
        if (airborne) {
          const u = (t * Math.PI) / 8
          const rise = Math.sin((t * Math.PI) / 16)
          x += 31 * (Math.sin(angle + u) - Math.sin(angle))
          z += 31 * (Math.cos(angle) - Math.cos(angle + u))
          y += 36 * rise ** 0.72
          e.set(-0.44 * Math.cos(u / 2), Math.PI / 2 - angle - u, 0.22)
        } else e.set(0.04 * Math.sin(time * 7 + id), id, 0)
        flock.setMatrixAt(n, matrix.compose(p.set(x, y, z), q.setFromEuler(e), size))
        flock.setColorAt(n, color.set(feather[id % 4]))
        attr.setX(n++, airborne ? id : -1)
      }
    }
    flock.count = n
    attr.needsUpdate = true
    flock.instanceMatrix.needsUpdate = true
    if (flock.instanceColor) flock.instanceColor.needsUpdate = true
  }
}
