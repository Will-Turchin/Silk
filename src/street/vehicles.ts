import * as T from 'three'
import {
  A,
  B,
  Block,
  Shape,
  Batch,
  paintMaterial,
  random,
  key,
  shadowMap,
  surface,
  avenue,
  transverse,
} from './model'
import { Kind, Vehicle, carPaint } from './traffic'
import type { Solid } from '../physics'

const black = 0x15191f,
  tyre = 0x191b20,
  glass = 0x354550,
  rail = 0xb0bac0,
  reflect = 0xe1ecf2,
  red = 0xb32314
// Rounded quarter panels at the ends of the sill. Split the seam normals at
// the beltline so the hood catches a different reflection from the doors.
function coachwork() {
  const points: number[] = [],
    faces: number[] = []
  const sections = [
    [-2.29, 0.794, 0.92],
    [-2.223, 0.876, 0.957],
    [-2.02, 0.919, 0.962],
    [-1.7, 0.932, 0.967],
    [-1, 0.922, 0.96],
    [0.67, 0.92, 0.961],
    [1.383, 0.932, 0.953],
    [1.95, 0.914, 0.897],
    [2.198, 0.872, 0.836],
    [2.285, 0.77, 0.783],
  ]
  const shape = [
    [-0.84, 0.324],
    [-0.969, 0.433],
    [-1, 0.71],
    [-0.99, 0.835],
    [-0.942, 0.953],
    [-0.843, 1],
    [0, 1.028],
    [0.843, 1],
    [0.942, 0.953],
    [0.99, 0.835],
    [1, 0.71],
    [0.969, 0.433],
    [0.84, 0.324],
  ]
  const n = shape.length
  for (let i = 0; i < sections.length; i++) {
    const [z, w, h] = sections[i]
    for (let j = 0; j < n; j++) {
      const k = i * n + j,
        l = i * n + ((j + 1) % n)
      const [a, b] = shape[j]
      points.push(a * w, b * h, z)
      if (i > 0) faces.push(k, l, k - n, l, l - n, k - n)
    }
  }
  const end = (sections.length - 1) * n
  for (let i = 1; i < n - 1; i++) faces.push(0, i, i + 1, end, end + i + 1, end + i)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}
function motor(kind: Kind | 'suv') {
  const taxi = kind === 'taxi',
    m = new Shape()
  const tall = kind === 'suv'
  m.add(coachwork(), 0, 0, 0, 1, 1, 1)
  m.box(0, 0.353, 0, 1.697, 0.113, 4.436, black)
  if (tall) {
    m.taper(0, 1.274, -0.291, 1.792, 0.705, 3.76, 1.615, 2.707, -0.345, glass)
    m.taper(0, 1.659, -0.639, 1.653, 0.093, 2.774, 1.479, 2.593, 0)
  } else {
    m.taper(0, 1.2, -0.09, 1.785, 0.598, 3.35, 1.422, 1.96, -0.17, glass)
    m.taper(0, 1.505, -0.26, 1.454, 0.073, 2.04, 1.26, 1.86, 0)
  }
  for (const s of [-1, 1]) {
    m.box(
      s * (tall ? 0.854 : 0.81),
      tall ? 1.294 : 1.194,
      -0.08,
      0.049,
      tall ? 0.732 : 0.64,
      0.138,
      black,
      0,
      0,
      s * (tall ? 0.132 : 0.288),
    )
    if (tall) {
      m.box(s * 0.848, 1.281, -2.059, 0.096, 0.729, 0.19, undefined, 0, 0.226, s * 0.132)
      m.box(s * 0.848, 1.281, -1.297, 0.049, 0.729, 0.132, black, 0, 0, s * 0.132)
      m.box(s * 0.626, 1.715, -0.626, 0.053, 0.064, 2.515, rail)
    } else m.box(s * 0.8, 1.176, -1.51, 0.077, 0.78, 0.133, undefined, 0, 0.681, s * 0.25)
    m.box(
      s * (tall ? 0.848 : 0.807),
      tall ? 1.271 : 1.173,
      1.149,
      0.063,
      tall ? 1.135 : 1.04,
      0.1,
      undefined,
      0,
      tall ? -0.889 : -0.962,
      s * (tall ? 0.093 : 0.19),
    )
    m.box(s * 0.987, 1.047, 0.84, 0.21, 0.107, 0.162, black)
    m.box(s * 0.658, 0.72, 2.238, 0.396, 0.141, 0.105, reflect, s * 0.221)
    m.box(s * 0.768, 0.547, 2.206, 0.174, 0.099, 0.076, black, s * 0.32)
    m.box(s * 0.659, 0.759, -2.268, 0.424, 0.143, 0.087, red, -s * 0.157)
    m.box(s * 0.902, 0.892, 0, 0.032, 0.022, 3.296, rail)
    m.box(s * 0.892, 0.425, 0, 0.036, 0.036, 2.112, 0x49484a)
    for (const z of [-1.08, 0.1]) m.box(s * 0.934, 0.811, z, 0.02, 0.042, 0.2, rail)
    if (taxi) {
      m.cyl(s * 0.938, 0.668, 0.42, 0.176, 0.018, black, 0.176, 12, 0, Math.PI / 2)
      m.box(s * 0.952, 0.67, 0.42, 0.014, 0.182, 0.04, 0xf5ae21)
      m.box(s * 0.952, 0.743, 0.42, 0.014, 0.034, 0.138, 0xf5ae21)
    }
  }
  if (taxi) {
    m.taper(0, 1.706, -0.32, 0.38, 0.368, 1.04, 0.22, 0.921, 0, 0xeee6c3)
    m.box(0, 1.564, -0.32, 0.537, 0.085, 1.18, black)
  }
  m.box(0, 0.612, 2.288, 0.925, 0.279, 0.04, black)
  for (let i = 0; i < 3; i++) m.box(0, 0.584 + i * 0.067, 2.309, 0.884, 0.018, 0.012, 0x62676b)
  m.box(0, 0.753, 2.297, 0.953, 0.033, 0.035, rail)
  m.box(0, 0.49, 2.314, 0.408, 0.129, 0.028, 0xf2e7d6)
  m.box(0, 0.622, -2.31, 0.408, 0.148, 0.028, 0xf9bb36)
  return m.make()
}
function commercial(kind: Kind) {
  const m = new Shape(),
    bus = kind === 'bus',
    van = kind === 'van' || kind === 'siren',
    emergency = kind === 'siren'
  const length = bus ? 10.8 : van ? 5.35 : 6.55
  const width = bus ? 2.46 : van ? 2 : 2.22
  const rise = bus ? 3.22 : van ? 2.43 : 3.02
  const half = length * 0.5
  m.box(0, 0.46, 0, width - 0.12, 0.29, length - 0.048, black)
  m.box(0, 0.925, 0, width, 0.78, length)
  m.box(0, 1.258, 0, width + 0.012, 0.075, length + 0.025, bus ? 0x175577 : emergency ? red : 0x55595c)
  if (bus) {
    m.box(0, 2.16, 0, width - 0.047, 1.78, length - 0.075, glass)
    m.box(0, rise - 0.252, 0, width, 0.515, length, 0xeeeae3)
    m.box(0, rise + 0.12, -2.86, 1.92, 0.27, 2.8, 0xb6bbb9)
    m.box(0, 2.649, half, 1.94, 0.32, 0.045, black)
    m.box(0, 2.649, half + 0.024, 0.93, 0.072, 0.012, 0xeeb456)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) m.box(s * 1.214, 2.048, -5.3 + i * 1.17, 0.084, 1.49, 0.115, black)
      m.box(s * 1.228, 1.403, -0.1, 0.058, 0.086, 10.33, 0x235579)
    }
    for (const z of [-1.65, 4.49]) m.box(-1.209, 1.371, z, 0.19, 2.21, 1.32, black)
  } else {
    m.taper(0, 1.714, half - 0.924, width - 0.05, 0.855, 1.81, width - 0.16, 1.26, -0.266, glass)
    m.box(0, 2.232, half - 1.14, width, 0.186, 1.48)
    m.box(0, (rise + 1.3) * 0.5, -0.82, width, rise - 1.3, length - 1.69)
    for (const s of [-1, 1]) {
      m.box(s * (width * 0.5 - 0.05), 1.726, half - 0.286, 0.077, 0.971, 0.125, undefined, 0, -0.55)
      m.box(s * (width * 0.5 + 0.077), 1.604, half - 0.776, 0.18, 0.33, 0.164, black)
      if (emergency) {
        m.box(s * 1.001, 1.904, -0.48, 0.018, 0.788, 0.203, red)
        m.box(s * 1.001, 1.904, -0.48, 0.018, 0.203, 0.788, red)
        m.box(s * 0.58, 2.47, 0.689, 0.794, 0.16, 0.344, s === 1 ? 0xc42915 : 0x2972db)
      }
    }
    m.box(0, 0.903, half, 0.92, 0.429, 0.075, black)
    m.box(0, 1.727, -half + 0.016, 0.042, rise - 1.48, 0.044, rail)
  }
  for (const s of [-1, 1]) {
    m.box(s * 0.759, 0.938, half, 0.31, 0.198, 0.062, reflect)
    m.box(s * 0.761, 0.927, -half, 0.282, 0.248, 0.059, red)
  }
  m.box(0, 0.661, -half - 0.035, 0.46, 0.181, 0.05, 0xefa12d)
  return m.make()
}
function cycle() {
  const m = new Shape()
  for (const s of [-1, 1]) {
    m.add(new T.TorusGeometry(0.338, 0.033, 5, 15), 0, 0.38, s * 0.569, 1, 1, 1, tyre, Math.PI / 2)
    m.cyl(0.015, 0.614, s * 0.421, 0.032, 0.57, 0x44879b, 0.032, 5, -s * 0.516)
    m.cyl(s * 0.104, 0.766, 0.073, 0.068, 0.545, 0x243346, 0.092, 6, -s * 0.43)
    m.cyl(s * 0.171, 1.271, 0.286, 0.067, 0.47, 0x995944, 0.068, 6, -0.805)
  }
  m.box(0, 0.689, 0, 0.065, 0.09, 1.019, 0x377e97)
  m.cyl(0, 1.237, 0.045, 0.153, 0.639, undefined, 0.225, 7, 0.43)
  m.cyl(0, 1.64, 0.247, 0.128, 0.241, 0xa97758, 0.14, 8)
  m.cyl(0, 1.792, 0.247, 0.169, 0.112, 0xdacead, 0.11, 8)
  return m.make()
}
function axle() {
  const m = new Shape()
  for (const x of [-0.826, 0.826]) {
    m.cyl(x, 0, 0, 0.34, 0.224, tyre, 0.34, 12, 0, Math.PI / 2)
    m.cyl(x * 1.136, 0, 0, 0.218, 0.024, rail, 0.218, 10, 0, Math.PI / 2)
    m.cyl(x * 1.145, 0, 0, 0.145, 0.023, black, 0.145, 8, 0, Math.PI / 2)
    for (let i = 0; i < 3; i++) m.box(x * 1.159, 0, 0, 0.021, 0.376, 0.038, rail, 0, (i * Math.PI) / 3)
  }
  return m.make()
}
function simplified() {
  const m = new Shape()
  m.box(0, 0.672, 0, 1.835, 0.76, 4.57)
  m.taper(0, 1.245, -0.154, 1.76, 0.52, 3.22, 1.417, 1.967, -0.14, glass)
  m.box(0, 1.515, -0.29, 1.412, 0.066, 1.97)
  m.box(0, 0.272, 0, 1.788, 0.426, 3.54, black)
  return m.make()
}
function glowMap() {
  // Project a pair of beams, narrow at each lamp and diffuse at the far end.
  const { ctx: c, texture } = surface(128, 256)
  const image = c.createImageData(128, 256)
  const r = random(197)
  for (let y = 0; y < 256; y++) {
    const t = y / 256
    const width = 6.2 + 22 * t
    const shoulder = 13 + 4 * t
    const decay = (1 - Math.exp(-21 * t)) * Math.exp(-3.25 * t) * (1 - t ** 4)
    for (let x = 0; x < 128; x++) {
      const offset = Math.abs(x - 63.5)
      const energy = Math.exp(-(((offset - shoulder) / width) ** 2)) + Math.exp(-(((offset + shoulder) / width) ** 2))
      const strength = decay * energy * (0.88 + r() * 0.24)
      image.data.set([251, 231, 205, 125 * strength], (y * 128 + x) * 4)
    }
  }
  c.putImageData(image, 0, 0)
  return texture
}
type Parked = { x: number; z: number; angle: number; color: number }

export class Fleet {
  readonly contacts: Solid[] = []
  private bodies: Solid[] = []
  private detailed: Record<Kind | 'suv', Batch>
  private lod: Batch
  private wheels: Batch
  private contact: Batch
  private lamps: Batch
  private beams: Batch
  private readonly pool: Batch[]
  private parked: Parked[] = []
  private night = { value: 0 }
  private illumination = new T.MeshBasicMaterial({
    map: glowMap(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  constructor(scene: T.Scene) {
    const paint = paintMaterial(this.night)
    this.detailed = {
      car: new Batch(scene, 'sedans', motor('car'), 260, paint),
      suv: new Batch(scene, 'SUVs', motor('suv'), 155, paint),
      taxi: new Batch(scene, 'cabs', motor('taxi'), 120, paint),
      van: new Batch(scene, 'vans', commercial('van'), 50, paint),
      truck: new Batch(scene, 'delivery', commercial('truck'), 50, paint),
      siren: new Batch(scene, 'ambulance', commercial('siren'), 30, paint),
      bus: new Batch(scene, 'buses', commercial('bus'), 30, paint),
      bike: new Batch(scene, 'bikes', cycle(), 50, paint),
    }
    this.lod = new Batch(scene, 'distant traffic', simplified(), 2600, paint, false)
    this.wheels = new Batch(scene, 'axles', axle(), 670)
    const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    this.contact = new Batch(
      scene,
      'contact',
      plane,
      1700,
      new T.MeshBasicMaterial({ map: shadowMap(), transparent: true, depthWrite: false }),
      false,
      false,
    )
    this.lamps = new Batch(
      scene,
      'headlamps',
      new T.BoxGeometry(0.37, 0.135, 0.078),
      2900,
      new T.MeshBasicMaterial({ color: 0xffffff }),
      false,
      false,
    )
    this.beams = new Batch(scene, 'beams', plane, 840, this.illumination, false, false)
    this.pool = [...Object.values(this.detailed), this.lod, this.wheels, this.contact, this.lamps, this.beams]
  }
  park(near: Block[]) {
    const cars = this.parked
    cars.length = 0
    for (const { i, j } of near) {
      const r = random(key(i, j) + 371)
      for (const s of [-1, 1]) {
        if (avenue(i, j))
          for (let k = 0; k < 9; k++) {
            if (r() < 0.52) continue
            cars.push({
              x: i * A + s * 10.62,
              z: j * B + 17.1 + k * 6.2,
              angle: s > 0 ? Math.PI : 0,
              color: carPaint(r()),
            })
          }
        if (transverse(i, j))
          for (let k = 0; k < 21; k++) {
            if (r() < 0.56) continue
            cars.push({
              x: i * A + 23.1 + k * 6.2,
              z: j * B + s * 5.67,
              angle: s * Math.PI * 0.5,
              color: carPaint(r()),
            })
          }
      }
    }
  }
  private place(
    x: number,
    z: number,
    a: number,
    color: number,
    d2: number,
    kind: Kind,
    spin: number,
    braking: boolean,
    moving: boolean,
    night: number,
    time: number,
  ) {
    const near = d2 < 108 ** 2
    const bus = kind === 'bus',
      van = kind === 'van' || kind === 'siren',
      truck = kind === 'truck'
    const long = bus || van || truck
    const length = bus ? 10.8 : van ? 5.35 : truck ? 6.55 : 4.57
    const width = bus ? 1.33 : van ? 1.085 : truck ? 1.21 : 1
    const s = Math.sin(a),
      c = Math.cos(a)
    if (kind === 'bike') {
      if (d2 < 113 ** 2) this.detailed.bike.at(x, 0.021, z, a, 1, 1, 1, color)
      return
    }
    if (d2 < 34 ** 2) {
      // Split long turning vehicles into short sections so the swept player
      // can clear a bus corner without hitting its entire axis-aligned extent.
      const parts = Math.abs(s * c) > 0.025 ? Math.ceil(length / 2.5) : 1
      const hx = Math.abs(c) * width * 0.92 + (Math.abs(s) * length * 0.48) / parts
      const hz = Math.abs(s) * width * 0.92 + (Math.abs(c) * length * 0.48) / parts
      const height = bus ? 3.22 : van ? 2.43 : truck ? 3.02 : kind === 'car' && color % 7 < 3 ? 1.72 : 1.56
      for (let j = 0; j < parts; j++) {
        const dz = ((j + 0.5) / parts - 0.5) * length
        const body = (this.bodies[this.contacts.length] ??= {
          min: new T.Vector3(),
          max: new T.Vector3(),
          material: 'metal',
        })
        body.min.set(x + s * dz - hx, 0.06, z + c * dz - hz)
        body.max.set(x + s * dz + hx, height, z + c * dz + hz)
        this.contacts.push(body)
      }
    }
    if (near || (long && d2 < 208 ** 2)) {
      const model = kind === 'car' && color % 7 < 3 ? 'suv' : kind
      this.detailed[model].at(x, 0.021, z, a, 1, 1, 1, color)
      const scale = long ? (bus ? 1.326 : 1.117) : 1
      const b = length * 0.322
      this.wheels.at(x + s * b, 0.34 * scale, z + c * b, a, width, scale, scale, undefined, spin)
      this.wheels.at(x - s * b, 0.34 * scale, z - c * b, a, width, scale, scale, undefined, spin)
    } else this.lod.at(x, 0.021, z, a, width, long ? (bus ? 2 : 1.52) : 1, length / 4.57, color)
    if (d2 < 416 ** 2) this.contact.at(x, 0.041, z, a, width * 3.68, 1, length * 1.49)
    if (!moving || d2 > 310 ** 2) return
    const half = length * 0.5 + 0.021
    if (night > 0.14) this.beams.at(x + s * (half + 6), 0.049, z + c * (half + 6), a, 6.6, 1, 12.3)
    const w = long ? 0.76 : 0.66
    for (let i = -1; i <= 1; i += 2) {
      const xx = x + i * c * w,
        zz = z - i * s * w
      if (night > 0.14 || d2 < 92 ** 2)
        this.lamps.at(
          xx + s * half,
          long ? 0.952 : 0.741,
          zz + c * half,
          a + i * 0.145,
          1,
          1,
          1,
          night > 0.14 ? 0xffeed0 : 0xbdcfdb,
        )
      if (braking || night > 0.18)
        this.lamps.at(xx - s * half, long ? 0.949 : 0.81, zz - c * half, a, 1, 1, 1, braking ? 0xff3b1e : 0xa62315)
      if (kind === 'siren')
        this.lamps.at(
          xx + s * 0.689,
          2.596,
          zz + c * 0.689,
          a,
          1.4,
          1.44,
          4,
          Math.sin(time * 15) * i > 0 ? 0xff432a : 0x3876ff,
        )
    }
  }
  update(cars: Vehicle[], eye: T.Vector3, time: number, night: number) {
    this.contacts.length = 0
    for (const b of this.pool) b.begin()
    this.night.value = night
    ;(this.lamps.mesh.material as T.MeshBasicMaterial).color.setScalar(1 + night * 4)
    this.illumination.opacity = night
    for (const c of cars) {
      if (c.dist2 > 480 ** 2) continue
      this.place(
        c.position.x,
        c.position.z,
        c.heading,
        c.color,
        c.dist2,
        c.kind,
        c.spin,
        c.braking,
        true,
        night,
        time,
      )
    }
    for (const p of this.parked) {
      const d2 = (eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 + eye.y ** 2
      if (d2 < 278 ** 2) this.place(p.x, p.z, p.angle, p.color, d2, 'car', 0, false, false, night, time)
    }
    for (const b of this.pool) b.end()
  }
}
