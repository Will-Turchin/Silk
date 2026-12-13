import * as T from 'three'
import { Batch, random, Shape, surface } from './model'

const bark = 0x50392a,
  iron = 0x27312f,
  steel = 0x79828a
export function createFoliage(scene: T.Object3D, time: { value: number }, limit = 880) {
  // Layered leaf sprays on crossed, pitched planes with outward-facing normals.
  const { ctx: c, texture } = surface(256, 256),
    r = random(4127)
  for (let j = 0; j < 95; j++) {
    const a = r() * 6.283,
      d = Math.sqrt(r()) * 100
    const x = 128 + Math.cos(a) * d,
      y = 128 + Math.sin(a) * d
    const value = 0.58 + r() * 0.37
    for (let i = 0; i < 65; i++) {
      const light = Math.min(250, Math.floor((r() * 0.33 + value) * 213))
      c.fillStyle = 'rgb(' + light + ',' + light + ',' + light + ')'
      c.beginPath()
      c.ellipse(x + (r() - 0.5) * 40, y + (r() - 0.5) * 39, 2 + r() * 3, 2 + r(), r() * 6, 0, Math.PI * 2)
      c.fill()
    }
  }
  const m = new Shape()
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996,
      t = 1 - (2 * (i + 0.5)) / 26,
      v = Math.sqrt(1 - t * t)
    const x = Math.cos(a) * v,
      y = t,
      z = Math.sin(a) * v
    const g = new T.PlaneGeometry(1, 1)
    m.add(
      g,
      x * 1.45,
      5.84 + y * 1.59,
      z * 1.45,
      2.85 + r(),
      2.63 + r(),
      1,
      0xffffff,
      a + r(),
      r() * 2 - 0.85,
      r() * 5,
    )
    for (let k = m.n.length - 12; k < m.n.length; k += 3) {
      m.n[k] = x
      m.n[k + 1] = 0.35 + 0.68 * y
      m.n[k + 2] = z
      const f = 0.77 + y * 0.22
      m.c[k] = f
      m.c[k + 1] = f
      m.c[k + 2] = f
    }
  }
  const mat = new T.MeshLambertMaterial({ map: texture, alphaTest: 0.38, side: T.DoubleSide, vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = time
    shader.vertexShader =
      'uniform float windTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec2 wp=instanceMatrix[3].xz;
      transformed.xz += vec2(.061,-.038)*sin(position.y*.48+wp.y+wp.x+windTime*1.6+position.x*.66);
    `,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `,
    )
  }
  return new Batch(scene, 'leaves', m.make(), limit, mat, true)
}
export function trunk() {
  const m = new Shape()
  m.cyl(0, 2, 0, 0.174, 4, bark, 0.109, 7)
  m.cyl(0, 0.21, 0, 0.255, 0.42, bark, 0.158, 7)
  m.cyl(-0.45, 3.409, 0.14, 0.092, 2.18, bark, 0.037, 5, 0.13, 0.51)
  m.cyl(0.534, 3.678, -0.227, 0.093, 2.22, bark, 0.042, 5, -0.26, -0.62)
  m.cyl(0.069, 3.999, 0.32, 0.075, 1.64, bark, 0.034, 5, 0.57, -0.16)
  return m.make()
}
function streetLamp() {
  const m = new Shape()
  m.cyl(0, 3.6, 0, 0.119, 7.2, steel, 0.069)
  m.cyl(0, 0.449, 0, 0.198, 0.894, iron, 0.175)
  m.cyl(-1.03, 7.637, 0, 0.067, 2.368, steel, 0.067, 6, 0, 1.163)
  m.cyl(-0.971, 7.275, 0, 0.038, 2.524, steel, 0.038, 6, 0, 0.884)
  m.taper(-2.346, 8.083, 0, 0.871, 0.161, 0.412, 0.547, 0.368, 0, 0x444948)
  return m.make()
}
function stopLight() {
  const m = new Shape()
  m.cyl(0, 3, 0, 0.136, 6, steel, 0.069)
  m.cyl(0, 0.473, 0, 0.22, 0.932, iron, 0.17)
  m.box(-2.29, 5.919, 0, 4.84, 0.127, 0.124, steel)
  m.cyl(-1.541, 5.463, 0, 0.057, 3.329, steel, 0.057, 6, 0, 1.269)
  m.box(-4.38, 5.324, 0, 0.49, 1.281, 0.381, 0xd99319)
  m.box(-4.38, 5.331, 0.196, 0.397, 1.163, 0.021, 0x32291c)
  for (let i = 0; i < 3; i++) {
    m.cyl(-4.38, 5.701 - i * 0.37, 0.24, 0.15, 0.092, 0x171c1d, 0.15, 9, Math.PI / 2)
    m.box(-4.38, 5.871 - i * 0.37, 0.311, 0.319, 0.037, 0.173, 0x51391a)
  }
  m.box(-0.841, 3.729, 0, 1.697, 0.409, 0.05, 0x124632)
  m.box(0.287, 2.504, 0.05, 0.508, 0.577, 0.41, 0xdd951b)
  m.box(0.287, 2.504, 0.269, 0.466, 0.536, 0.055, 0x1a2022)
  return m.make()
}
function hydrant() {
  const m = new Shape()
  m.cyl(0, 0.412, 0, 0.136, 0.824, 0xae3223, 0.136, 8)
  m.cyl(0, 0.859, 0, 0.166, 0.177, 0x952313, 0.084, 8)
  for (const y of [0.095, 0.746]) m.cyl(0, y, 0, 0.171, 0.06, iron)
  m.cyl(0, 0.594, 0, 0.067, 0.445, iron, 0.067, 7, 0, Math.PI / 2)
  m.cyl(0, 0.496, 0.151, 0.103, 0.121, 0x7c7971, 0.076, 8, Math.PI / 2)
  return m.make()
}
function waste() {
  const m = new Shape()
  m.cyl(0, 0.524, 0, 0.299, 1, 0x2f4643, 0.357, 10)
  m.cyl(0, 1.058, 0, 0.382, 0.124, iron, 0.331, 10)
  m.cyl(0, 1.118, 0, 0.279, 0.015, 0x111817, 0.279, 10)
  m.cyl(0, 0.83, 0, 0.355, 0.077, 0x3c9296, 0.357, 10)
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.334,
      z = 0.67 + (i % 2) * 0.377
    m.add(new T.IcosahedronGeometry(1, 1), x, 0.27, z, 0.284, 0.325, 0.296, 0x22212a, i, 0.62 * i)
    m.cyl(x, 0.552, z, 0.06, 0.147, 0x2e2e38, 0.078, 5, 0, i * 0.395)
  }
  return m.make()
}
function bench() {
  const m = new Shape()
  for (const x of [-0.739, 0.739]) {
    m.box(x, 0.342, 0, 0.058, 0.684, 0.529, iron)
    m.box(x, 0.704, -0.251, 0.062, 0.672, 0.061, iron, 0, -0.227)
  }
  for (let i = 0; i < 5; i++) {
    m.box(0, 0.462, -0.204 + i * 0.104, 1.918, 0.047, 0.092, 0x986338)
    m.box(0, 0.592 + i * 0.106, -0.183 - i * 0.024, 1.918, 0.086, 0.046, 0x895b39, 0, -0.204)
  }
  return m.make()
}
function subway() {
  const m = new Shape()
  m.box(0, 0.027, 0, 1.571, 0.033, 3.901, 0x181d1e)
  for (const s of [-1, 1]) {
    m.box(s * 0.844, 0.227, 0, 0.187, 0.456, 4.15, 0x989482)
    m.cyl(s * 0.862, 1.151, 1.943, 0.074, 2.302, iron)
    m.cyl(s * 0.846, 1.06, 0, 0.061, 4.151, iron, 0.062, 6, Math.PI / 2)
    for (let i = 0; i < 14; i++) m.box(s * 0.844, 0.764, -1.949 + i * 0.294, 0.044, 0.627, 0.044, 0x274236)
    m.add(new T.SphereGeometry(0.151, 9, 6), s * 0.862, 2.29, 1.943, 1, 1, 1, 0x4c9e65)
  }
  m.box(0, 0.684, -2, 1.752, 0.789, 0.128, iron)
  m.box(0, 1.489, -1.957, 1.826, 0.881, 0.148, 0x12171a)
  return m.make()
}
function cart() {
  const m = new Shape()
  m.box(0, 0.618, 0, 1.743, 0.863, 0.821, 0xd6cb94)
  m.box(0, 0.636, 0.421, 1.597, 0.677, 0.032, 0xb92e1e)
  m.box(0, 1.075, 0, 1.894, 0.078, 1.004, 0xc1ccd0)
  for (const s of [-1, 1]) {
    m.cyl(s * 0.673, 0.259, 0, 0.263, 0.917, iron, 0.265, 9, Math.PI / 2)
    m.box(s * 0.73, 1.388, -0.32, 0.052, 0.615, 0.048, iron)
    m.cyl(s * 0.157, 1.277, 0.086, 0.117, 0.34, s === 1 ? 0xdd3528 : 0xe8c233, 0.115)
  }
  m.box(0, 1.699, -0.149, 1.614, 0.039, 0.598, 0xdae1e0)
  m.cyl(0, 1.824, -0.14, 0.041, 1.615, steel)
  const cap = new T.CylinderGeometry(0.103, 1.368, 0.54, 1, 1, true, 0, Math.PI / 5)
  for (let i = 0; i < 10; i++) m.add(cap, 0, 2.422, 0, 1, 1, 1, i % 2 ? 0x2677ab : 0xf1cd31, i * Math.PI * 0.2)
  return m.make()
}
function cones() {
  const m = new Shape()
  for (let i = 0; i < 3; i++) {
    const x = i * 0.581
    m.box(x, 0.036, 0, 0.413, 0.072, 0.428, iron, 0.34 * i)
    m.cyl(x, 0.361, 0, 0.175, 0.649, 0xf56313, 0.041)
    m.cyl(x, 0.444, 0, 0.111, 0.121, 0xeaddc7, 0.085)
  }
  return m.make()
}
export function streetProps(scene: T.Scene, time: { value: number }) {
  return {
    foliage: createFoliage(scene, time),
    trunk: new Batch(scene, 'tree trunks', trunk(), 880),
    streetLamp: new Batch(scene, 'lampposts', streetLamp(), 480),
    signal: new Batch(scene, 'lights', stopLight(), 230),
    hydrant: new Batch(scene, 'hydrants', hydrant(), 100),
    waste: new Batch(scene, 'bins', waste(), 65),
    bench: new Batch(scene, 'benches', bench(), 113),
    subway: new Batch(scene, 'subways', subway(), 40),
    cart: new Batch(scene, 'vendors', cart(), 34),
    cones: new Batch(scene, 'construction', cones(), 50),
  }
}
