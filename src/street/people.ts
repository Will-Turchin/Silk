import * as T from 'three'
import { A, B, Batch, Block, key, random, Shape, shadowMap, inPark, avenue, transverse } from './model'
import { phase } from './traffic'

interface Walker {
  x: number
  z: number
  angle: number
  height: number
  speed: number
  color: number
  seed: number
  style: number
  phase: number
}
const fabrics = [
  0x303747, 0x424344, 0x748595, 0xdcd5b2, 0x875753, 0xb17139, 0xc6c3c1, 0xc4cbce, 0x7699b4, 0xc27a88, 0x243153,
  0x382d35, 0x585254, 0x7e896a, 0xaf3c30, 0xe0a931, 0x20212a, 0x6f9fa1, 0x297191,
]
function person(style: number) {
  const bag = style === 1,
    phone = style === 2,
    coat = style === 3
  const m = new Shape(),
    limbs: number[] = []
  const head = new T.SphereGeometry(1, 8, 6)
  const tag = (value: number) => {
    while (limbs.length < m.p.length / 3) limbs.push(value)
  }
  m.cyl(0, 1.189, 0, 0.183, 0.535, undefined, 0.223, 9)
  m.cyl(0, 1.442, 0, 0.218, 0.091, undefined, 0.091, 9)
  m.cyl(0, 1.49, 0, 0.071, 0.133, 0xb38067, 0.078, 7)
  m.add(head, 0, 1.631, 0.026, 0.105, 0.146, 0.12, 0xc7906e)
  m.add(head, 0, 1.703, 0.006, 0.117, 0.093, 0.132, 0x33251e)
  m.add(head, 0, 1.658, -0.037, 0.115, 0.103, 0.094, 0x33251e)
  m.box(0, 1.621, 0.141, 0.027, 0.054, 0.035, 0xb38067, 0, -0.26)
  m.box(0, 1.576, 0.127, 0.044, 0.009, 0.02, 0x834836)
  for (const s of [-1, 1]) {
    m.box(s * 0.043, 1.644, 0.132, 0.025, 0.011, 0.012, 0x33251e, 0, 0, s * 0.074)
    m.box(s * 0.043, 1.661, 0.129, 0.046, 0.009, 0.014, 0x583728, 0, 0, -s * 0.094)
    m.cyl(s * 0.103, 1.616, 0.02, 0.019, 0.045, 0xb58064, 0.023, 6)
  }
  if (coat || phone) {
    m.add(head, 0, 1.558, -0.081, 0.137, 0.173, 0.086, 0x33251e)
    m.cyl(0, 1.022, 0, 0.214, 0.165, undefined, 0.165, 8)
    m.cyl(0, 1.451, 0, 0.134, 0.091, 0xe0ceba, 0.108, 7)
    if (coat) {
      m.cyl(0, 0.851, 0, 0.254, 0.315, undefined, 0.209, 9)
      m.box(0, 1.072, 0.18, 0.014, 0.721, 0.012, 0x6e6562)
    }
  }
  if (bag) {
    m.taper(0, 1.212, -0.24, 0.331, 0.394, 0.241, 0.286, 0.151, 0.041, 0x514138)
    m.taper(0, 1.131, -0.389, 0.274, 0.18, 0.088, 0.252, 0.082, 0.014, 0x735740)
    m.box(0, 1.215, -0.434, 0.244, 0.012, 0.012, 0xaa916c)
    m.box(0, 1.322, -0.327, 0.084, 0.064, 0.033, 0xbb925f)
    for (const s of [-1, 1]) m.box(s * 0.124, 1.319, 0.159, 0.041, 0.345, 0.037, 0x443b31, 0, -0.329)
  }
  for (let i = 0; i < m.p.length; i += 3) if (m.p[i + 1] < 1.48) m.p[i + 2] *= 0.71
  tag(0)
  for (const side of [-1, 1]) {
    m.cyl(side * 0.101, 0.759, 0, 0.081, 0.464, 0x313641, 0.103, 7)
    tag(side)
    m.cyl(side * 0.102, 0.331, 0, 0.061, 0.476, 0x323743, 0.083, 7)
    m.taper(side * 0.102, 0.067, 0.046, 0.152, 0.118, 0.279, 0.124, 0.169, -0.035, 0x272729)
    m.box(side * 0.102, 0.019, 0.046, 0.148, 0.035, 0.268, 0xc6c3ba)
    tag(2 * side)
    m.cyl(side * 0.22, 1.291, 0, 0.054, 0.318, undefined, 0.078, 7, 0, side * 0.145)
    m.cyl(side * 0.197, 1.428, 0, 0.081, 0.065, undefined, 0.049, 7, 0, side * 0.31)
    if (phone && side === 1) {
      m.cyl(0.194, 1.175, 0.154, 0.043, 0.344, undefined, 0.066, 7, 1.247, 0.598)
      m.cyl(0.13, 1.242, 0.292, 0.038, 0.14, 0xb57e5f, 0.044, 6, 0.851)
      m.box(0.116, 1.282, 0.336, 0.076, 0.144, 0.01, 0x2b3033, 0, 0.357)
      m.box(0.116, 1.284, 0.328, 0.069, 0.128, 0.01, 0x849dae, 0, 0.357)
      tag(0)
      continue
    }
    m.cyl(side * 0.239, 1.021, 0.051, 0.04, 0.303, bag ? 0xb47d60 : undefined, 0.063, 7, -0.31)
    m.cyl(side * 0.239, 0.832, 0.113, 0.035, 0.133, 0xb57e5f, 0.047, 6, -0.161)
    if (coat && side === -1) {
      m.taper(-0.313, 0.575, 0.107, 0.162, 0.322, 0.298, 0.161, 0.318, 0, 0xad885d)
      for (const d of [-1, 1]) m.box(-0.289, 0.777, 0.113 + d * 0.054, 0.012, 0.134, 0.014, 0x57381f)
    }
    tag(3 * side)
  }
  const geometry = m.make()
  geometry.setAttribute('part', new T.Float32BufferAttribute(limbs, 1))
  return geometry
}
const motion = `
  attribute float part;
  attribute vec4 gait;
  vec2 turn(vec2 p,float angle) {
    float c=cos(angle), s=sin(angle);
    return mat2(c,s,-s,c)*p;
  }
`
const stride = `
  #include <begin_vertex>
  float cycle = gait.x * sign(part);
  float swing = gait.y;
  float limb=abs(part);
  if(limb==2.){
    transformed.yz=turn(transformed.yz-vec2(.552,0.), max(.0,sign(part)*gait.z)*swing*.72)+vec2(.552,0.);
  }
  if(limb==1.||limb==2.){
    transformed.yz=turn(transformed.yz-vec2(.971,.0),cycle*.406*swing)+vec2(.971,0.);
  }
  if(limb==3.){
    transformed.yz=turn(transformed.yz-vec2(1.438,.0),-cycle*.42*swing)+vec2(1.438,0.);
  }
  if(transformed.y>1.495) {
    transformed.yz=turn(transformed.yz-vec2(1.495,0.),-gait.w)+vec2(1.495,0.);
  }
  transformed.y-=gait.x*gait.x*.037*swing;
`
function wardrobe(scene: T.Scene, style: number) {
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      motion +
      shader.vertexShader.replace('#include <begin_vertex>', stride).replace(
        '#include <color_vertex>',
        `
        #include <color_vertex>
        if(color.r<.999)vColor.xyz=color;
        float tint=fract(instanceColor.r*43.3+instanceColor.g*41.7);
        if(color.r>.38&&color.r<.62)vColor.rgb*=.45+1.12*tint;
        if(color.r<.12&&position.y>1.49&&tint>.83)vColor.rgb*=vec3(8.,6.,3.);
      `,
      )
  }
  const geo = person(style)
  geo.setAttribute('gait', new T.InstancedBufferAttribute(new Float32Array(180 * 4), 4).setUsage(T.DynamicDrawUsage))
  const group = new Batch(scene, 'walkers', geo, 180, material)
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  depth.onBeforeCompile = (shader) => {
    shader.vertexShader = motion + shader.vertexShader.replace('#include <begin_vertex>', stride)
  }
  group.mesh.customDepthMaterial = depth
  return group
}
export class People {
  private models: Batch[]
  private far: Batch
  private contact: Batch
  private all: Batch[]
  private walkers: Walker[] = []
  private count = 0
  constructor(scene: T.Scene) {
    this.models = [0, 1, 2, 3].map((style) => wardrobe(scene, style))
    const g = new Shape()
      .box(0, 1.18, 0, 0.481, 0.66, 0.324)
      .box(0, 0.458, 0, 0.347, 0.902, 0.213, 0x3a404b)
      .box(0, 1.611, 0, 0.227, 0.326, 0.246, 0x94624a)
      .make()
    const m = new T.MeshLambertMaterial({ vertexColors: true })
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_vertex>',
        `
      #include <color_vertex>
      if(color.r<.999)vColor.xyz=color;
    `,
      )
    }
    this.far = new Batch(scene, 'distant crowds', g, 1240, m, false)
    this.contact = new Batch(
      scene,
      'foot contact',
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      920,
      new T.MeshBasicMaterial({ map: shadowMap(), transparent: true, depthWrite: false }),
      false,
      false,
    )
    this.all = [...this.models, this.far, this.contact]
  }
  begin(eye: T.Vector3) {
    this.count = 0
    if (eye.z > -1270 || eye.z < -3610 || Math.abs(eye.x) > 590) return
    const r = random(14253)
    for (let k = 0; k < 400; k++) {
      this.spawn(0, 0, r() > 0.5 ? 1 : -1, 4, 1.05 + r() * 1.21, r(), r() * 4976)
    }
    for (let k = 0; k < 85; k++) {
      this.spawn(0, 0, r() > 0.5 ? 1 : -1, 5, 2.37 + r() * 1.15, r(), r() * 3320)
    }
  }
  private spawn(x: number, z: number, angle: number, style: number, speed: number, seed: number, clock: number) {
    const w = (this.walkers[this.count] ??= {} as Walker)
    w.x = x
    w.z = z
    w.angle = angle
    w.height = 0.893 + seed * 0.212
    w.style = style
    w.speed = speed
    w.seed = seed
    w.phase = clock
    w.color = fabrics[Math.floor(((seed * 37) % 1) * fabrics.length)]
    this.count++
  }
  vendor(x: number, z: number) {
    this.spawn(x, z, -Math.PI * 0.5, 3, 0, 0.26, 0)
    this.spawn(x + 0.46, z + 1.139, Math.PI * 1.13, 3, 0, 0.64, 0)
  }
  block(b: Block) {
    const r = random(key(b.i, b.j) ^ 4333),
      x = b.i * A,
      z = b.j * B
    const base = phase(b.i, b.j, 0)
    const park = inPark(b.i, b.j)
    if (!park)
      for (let k = 0; k < 49; k++) {
        const speed = r() > 0.94 ? 2.72 : 1 + r() * 0.72
        this.spawn(x, z, r() > 0.5 ? 1 : -1, 0, speed, r(), r() * 418)
      }
    for (let k = 0; k < 13; k++) {
      const side = k % 2 === 0 ? 1 : -1
      if (k < 7) {
        if (avenue(b.i, b.j) && avenue(b.i, b.j - (side < 0 ? 1 : 0)))
          this.spawn(
            x,
            z + side * (8.02 + Math.floor(k / 2) * 0.695 + r() * 0.23),
            r() > 0.5 ? 1 : -1,
            1,
            1.78 + r() * 0.28,
            r(),
            base,
          )
      } else if (transverse(b.i, b.j) && transverse(b.i - (side < 0 ? 1 : 0), b.j)) {
        this.spawn(
          x + side * (13.12 + Math.floor((k - 7) / 2) * 0.838 + r() * 0.28),
          z,
          r() > 0.5 ? 1 : -1,
          2,
          1.29 + r() * 0.42,
          r(),
          base,
        )
      }
    }
    if (park) return
    const a = x + 19 + r() * 93
    this.spawn(a, z + 8.186, 1.395, 3, 0, r(), 0)
    this.spawn(a + 1.04, z + 8.566, -1.99, 3, 0, r(), 0)
    this.spawn(a + 0.72, z + 7.717, -0.25, 3, 0, r(), 0)
    if (b.park)
      for (let k = 0; k < 12; k++) {
        this.spawn(x + 18 + r() * 129, z + 13 + r() * 55, r() * Math.PI * 2, 3, 0, r(), 0)
      }
  }
  update(time: number, eye: T.Vector3) {
    for (const b of this.all) b.begin()
    for (let n = 0; n < this.count; n++) {
      const w = this.walkers[n],
        seed = w.seed,
        h = w.height
      let x = w.x,
        z = w.z,
        a = w.angle,
        speed = w.speed,
        y = 0.133
      if (w.style === 0) {
        const lane = (((seed * 61) % 1) - 0.5) * 1.12
        const width = 142 - 2 * lane,
          depth = 66 - 2 * lane,
          period = 2 * (width + depth)
        const path = (((time * speed * a + w.phase) % period) + period) % period
        if (path < width) {
          x += 15 + lane + path
          z += 9 + lane
          a *= Math.PI / 2
        } else if (path < width + depth) {
          x += 157 - lane
          z += 9 + lane + path - width
          a = a > 0 ? 0 : Math.PI
        } else if (path < width * 2 + depth) {
          x += 157 - lane - (path - width - depth)
          z += 75 - lane
          a *= -Math.PI / 2
        } else {
          x += 15 + lane
          z += 75 - lane - (path - width * 2 - depth)
          a = a > 0 ? Math.PI : 0
        }
      } else if (w.style <= 2) {
        const cross = w.style === 1,
          half = (cross ? 13.48 : 8.55) + seed * 0.48
        const clock = (time + w.phase + (cross ? 22 : 0)) % 108
        const travel = ((clock % 54) - seed * 1.78) * speed
        const sign = clock < 54 ? a : -a
        const offset = sign * (Math.max(0, Math.min(half * 2, travel)) - half)
        if (travel <= 0 || travel >= half * 2) speed = 0
        y = Math.abs(offset) < (cross ? 12 : 7) ? 0.025 : 0.133
        if (cross) {
          x += offset
          a = (sign * Math.PI) / 2
        } else {
          z += offset
          a = sign === 1 ? 0 : Math.PI
        }
        if (travel > half * 2) a += Math.PI
      } else if (w.style === 4) {
        const lane = (seed - 0.5) * 1.48
        const t = (((time * speed * a + w.phase) % 4976) + 4976) % 4976
        y = 0.158
        if (t < 658) {
          x = t - 329
          z = -3351 + lane
          a *= Math.PI / 2
        } else if (t < 2488) {
          x = 329 - lane
          z = -3351 + t - 658
          a = a > 0 ? 0 : Math.PI
        } else if (t < 3146) {
          x = 329 - (t - 2488)
          z = -1521 - lane
          a *= -Math.PI / 2
        } else {
          x = -329 + lane
          z = -1521 - (t - 3146)
          a = a > 0 ? Math.PI : 0
        }
      } else if (w.style === 5) {
        const t = (time * speed + w.phase) % 3320
        z = -3270 + (t < 1660 ? t : 3320 - t)
        x = 258 + 31 * Math.sin(z * 0.015) - 9 * Math.cos(z * 0.021) + (seed - 0.5) * 2
        y = 0.165
        a = Math.atan(0.465 * Math.cos(z * 0.015) + 0.189 * Math.sin(z * 0.021)) + (t < 1660 ? 0 : Math.PI)
      }
      const d = (x - eye.x) ** 2 + (z - eye.z) ** 2 + eye.y ** 2
      if (d > 195 ** 2) continue
      if (d < 60 ** 2) {
        const model = speed > 2 ? 1 : seed > 0.72 ? 1 : seed < 0.19 ? 2 : seed < 0.376 ? 3 : 0
        const batch = this.models[model]
        if (batch.mesh.count >= batch.limit) continue
        const attribute = batch.mesh.geometry.getAttribute('gait')
        const t = time * (speed * 2.6 + 2.35) + seed * 47
        attribute.setXYZW(
          batch.mesh.count,
          Math.sin(t),
          speed === 0 ? 0.038 : speed > 2 ? 1.36 : 0.866,
          Math.cos(t),
          d < 130 && eye.y > 3 ? 0.42 : seed < 0.19 ? -0.537 : 0.043 * Math.sin(t * 0.48),
        )
        batch.at(x, y, z, a, h * (0.84 + seed * 0.26), h, h, w.color)
      } else this.far.at(x, y, z, a, h, h, h, w.color)
      if (d < 138 ** 2) this.contact.at(x, y + 0.012, z, a, 1.02, 1, 1.3)
    }
    for (const b of this.all) b.end()
    for (const m of this.models) m.mesh.geometry.getAttribute('gait').needsUpdate = true
  }
}
