import * as T from 'three'
import { print, mask, jersey } from './inks'

const V = T.Vector3,
  yAxis = new V(0, 1, 0)
type Vec = T.Vector3
type Ring = [number, number, number, number?]
// Sculpt the cross sections in metres. The UV seam is behind the figure.
function shape(parent: T.Group, mat: T.Material, rings: Ring[], count = 24) {
  const points = [],
    normals = [],
    uv = [],
    faces = []
  for (let j = 0; j < rings.length; j++) {
    const [y, rx, rz, offset = 0] = rings[j]
    const a = rings[Math.max(0, j - 1)],
      b = rings[Math.min(rings.length - 1, j + 1)]
    for (let i = 0; i <= count; i++) {
      const angle = (i / count - 0.5) * Math.PI * 2,
        s = Math.sin(angle),
        c = -Math.cos(angle)
      points.push(rx * s, y, rz * c + offset)
      uv.push(i / count, (y - rings[0][0]) / (rings.at(-1)![0] - rings[0][0]))
      const tangent = new V((b[1] - a[1]) * s, b[0] - a[0], (b[2] - a[2]) * c + (b[3] || 0) - (a[3] || 0))
      const normal = tangent.cross(new V(-rx * c, 0, rz * s)).normalize()
      normals.push(normal.x, normal.y, normal.z)
      const k = j * (count + 1) + i
      if (i && j) faces.push(k - count - 2, k - 1, k, k - count - 2, k, k - count - 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  const m = new T.Mesh(g, mat)
  m.castShadow = true
  parent.add(m)
  return m
}
function link(mesh: T.Object3D, base: Vec, end: Vec) {
  const axis = new V().subVectors(base, end)
  mesh.position.copy(end)
  mesh.scale.y = axis.length()
  mesh.quaternion.setFromUnitVectors(yAxis, axis.normalize())
}
function joint(a: Vec, b: Vec, pole: Vec, l: number, r: number) {
  const axis = new V().subVectors(b, a)
  const d = Math.min(axis.length(), l + r - 0.0001)
  axis.normalize()
  const h = (d * d + l * l - r * r) / (2 * d)
  return pole
    .addScaledVector(axis, -pole.dot(axis))
    .setLength(Math.sqrt(Math.max(0, l * l - h * h)))
    .addScaledVector(axis, h)
    .add(a)
}
const black = print(0x080812),
  red = print(0xf70430),
  sole = print(0x38324c)
class Side {
  thigh: T.Mesh
  shin: T.Mesh
  sleeve: T.Mesh
  forearm: T.Mesh
  wrist = new T.Group()
  shoe = new T.Group()
  fingers: T.Group[] = []
  constructor(
    parent: T.Group,
    readonly s: number,
  ) {
    this.thigh = shape(parent, black, [
      [-0.09, 0.01, 0.01],
      [0, 0.057, 0.064],
      [0.16, 0.061, 0.064],
      [0.5, 0.082, 0.096],
      [0.76, 0.091, 0.101],
      [1, 0.086, 0.091],
      [1.12, 0.043, 0.043],
      [1.16, 0.001, 0.001],
    ])
    this.shin = shape(parent, black, [
      [-0.09, 0.02, 0.018],
      [0, 0.037, 0.039],
      [0.22, 0.036, 0.041],
      [0.57, 0.058, 0.068],
      [0.74, 0.061, 0.073],
      [0.95, 0.051, 0.056],
      [1.06, 0.049, 0.052],
      [1.13, 0.001, 0.001],
    ])
    this.sleeve = shape(parent, black, [
      [-0.1, 0.005, 0.005],
      [0, 0.044, 0.043],
      [0.23, 0.048, 0.051],
      [0.54, 0.061, 0.065],
      [0.73, 0.057, 0.061],
      [0.88, 0.064, 0.068],
      [1.1, 0.059, 0.062],
      [1.2, 0.001, 0.001],
    ])
    const patch = shape(parent, red, [
      [0.68, 0.051, 0.05],
      [0.86, 0.067, 0.07],
      [1, 0.073, 0.077],
      [1.12, 0.063, 0.067],
      [1.2, 0.046, 0.048],
      [1.26, 0.001, 0.001],
    ])
    this.sleeve.add(patch)
    this.forearm = shape(parent, black, [
      [-0.05, 0.027, 0.026],
      [0.08, 0.033, 0.032],
      [0.39, 0.043, 0.044],
      [0.69, 0.055, 0.057],
      [0.87, 0.051, 0.053],
      [1, 0.042, 0.043],
      [1.11, 0.001, 0.001],
    ])
    parent.add(this.wrist, this.shoe)
    shape(this.shoe, red, [
      [-0.079, 0.048, 0.127, -0.064],
      [-0.059, 0.056, 0.141, -0.073],
      [-0.025, 0.054, 0.136, -0.069],
      [0.001, 0.052, 0.095, -0.034],
      [0.041, 0.046, 0.057],
      [0.072, 0.045, 0.052],
      [0.079, 0.029, 0.044],
    ])
    shape(
      this.shoe,
      sole,
      [
        [-0.091, 0.001, 0.001, -0.07],
        [-0.088, 0.054, 0.14, -0.071],
        [-0.07, 0.058, 0.145, -0.072],
        [-0.062, 0.054, 0.141, -0.071],
      ],
      18,
    )
    shape(this.shoe, black, [
      [-0.039, 0.057, 0.11, -0.046],
      [-0.014, 0.055, 0.103, -0.038],
      [0.012, 0.05, 0.079, -0.016],
      [0.04, 0.037, 0.054],
    ])
    shape(
      this.wrist,
      red,
      [
        [-0.105, 0.01, 0.01],
        [-0.093, 0.047, 0.017],
        [-0.061, 0.046, 0.023],
        [-0.03, 0.038, 0.024],
        [0.014, 0.033, 0.031],
        [0.044, 0.038, 0.033],
        [0.062, 0.032, 0.031],
      ],
      16,
    )
    shape(
      this.wrist,
      black,
      [
        [-0.09, 0.047, 0.016],
        [-0.071, 0.048, 0.023],
        [-0.04, 0.044, 0.026],
        [-0.008, 0.03, 0.026],
      ],
      16,
    )
    const finger = new T.CapsuleGeometry(0.0105, 0.069, 4, 8)
    for (let i = 0; i < 5; i++) {
      const digit = new T.Group(),
        phalanx = new T.Mesh(finger, red)
      digit.add(phalanx)
      phalanx.position.y = -0.03
      digit.scale.y = [0.95, 1.04, 0.96, 0.8, 0.84][i]
      digit.position.set((i === 4 ? -0.038 : (i - 1.5) * 0.022) * s, i === 4 ? -0.042 : -0.091, 0)
      this.fingers.push(digit)
      this.wrist.add(digit)
    }
  }
  pose(chest: T.Group, crouch: number, spread: number, reach: number, tuck: number, flutter: number) {
    const s = this.s,
      cast = s > 0 ? reach : 0
    const hip = new V(0.089 * s, 0, 0)
    const ankle = new V(
      s * (0.115 + 0.17 * tuck + s * 0.047),
      -0.849 + tuck * (s === 1 ? 0.372 : 0.114),
      0.086 + tuck * 0.351 + 0.081 * flutter + 0.06 * s,
    )
    ankle.lerp(new V(s > 0 ? 0.362 : -0.51, -0.33, s > 0 ? -0.082 : 0.21), crouch)
    const knee = joint(hip, ankle, new V(s * (0.27 + crouch * 1.08), 0.14, -1), 0.452, 0.445)
    link(this.thigh, hip, knee)
    link(this.shin, knee, ankle)
    this.shoe.position.copy(ankle)
    this.shoe.rotation.set(
      -(0.76 + tuck * 0.63 + 0.23 * flutter) * (1 - crouch),
      -s * (0.23 + crouch * 0.67),
      -0.19 * s * tuck,
    )
    const shoulder = new V(0.194 * s, 0.52, 0).applyQuaternion(chest.quaternion)
    const hand = new V(s * (0.29 + spread * 0.49), -0.059 + 0.48 * spread + 0.09 * flutter, 0.13 + 0.04 * flutter)
    hand.lerp(new V(s > 0 ? 0.101 : -0.225, -0.304, s > 0 ? -0.401 : -0.35), crouch)
    hand.lerp(new V(0.352, 0.961, -0.337), cast)
    const elbow = joint(shoulder, hand, new V(0.35 * s, -0.36, 0.9), 0.333, 0.317)
    link(this.sleeve, shoulder, elbow)
    link(this.forearm, elbow, hand)
    this.wrist.position.copy(hand)
    const direction = hand
      .clone()
      .sub(elbow)
      .normalize()
      .lerp(new V(0.23 * s, -0.74, -0.61), crouch)
    this.wrist.quaternion.setFromUnitVectors(new V(0, -1, 0), direction.normalize())
    this.wrist.rotateY(s * spread * 0.73)
    this.fingers.forEach((digit, i) => {
      digit.rotation.z = s * (i === 4 ? -0.94 : (i - 1.5) * (0.118 + 0.16 * spread))
      digit.rotation.x = (i === 1 || i === 2 ? cast * 1.83 : 0) + 0.17 * (1 - spread)
    })
  }
}
export class Hero {
  root = new T.Group()
  chest = new T.Group()
  head = new T.Group()
  sides = [new Side(this.root, -1), new Side(this.root, 1)]
  constructor(scene: T.Scene) {
    scene.add(this.root)
    this.root.add(this.chest)
    this.chest.add(this.head)
    this.head.position.set(0, 0.643, -0.052)
    shape(
      this.chest,
      print(0xffffff, jersey()),
      [
        [-0.103, 0.005, 0.01],
        [-0.076, 0.114, 0.084],
        [0, 0.166, 0.115],
        [0.083, 0.155, 0.106],
        [0.173, 0.127, 0.091],
        [0.258, 0.135, 0.102],
        [0.34, 0.16, 0.112],
        [0.433, 0.197, 0.121, -0.011],
        [0.49, 0.208, 0.123, -0.014],
        [0.532, 0.212, 0.103],
        [0.559, 0.174, 0.093],
        [0.58, 0.117, 0.076],
        [0.61, 0.069, 0.068],
        [0.628, 0.051, 0.056],
      ],
      48,
    )
    shape(this.chest, black, [
      [0.56, 0.081, 0.074],
      [0.626, 0.06, 0.063, -0.014],
      [0.709, 0.061, 0.067, -0.037],
      [0.725, 0.043, 0.05, -0.045],
    ])
    shape(
      this.head,
      print(0xffffff, mask()),
      [
        [-0.017, 0.003, 0.004, -0.044],
        [-0.008, 0.041, 0.049, -0.043],
        [0.019, 0.066, 0.076, -0.032],
        [0.059, 0.084, 0.096, -0.023],
        [0.094, 0.096, 0.109, -0.014],
        [0.13, 0.105, 0.118, -0.006],
        [0.162, 0.108, 0.123],
        [0.187, 0.106, 0.118, 0.005],
        [0.215, 0.096, 0.108, 0.008],
        [0.239, 0.082, 0.091, 0.01],
        [0.257, 0.063, 0.069, 0.011],
        [0.27, 0.039, 0.043, 0.012],
        [0.277, 0.001, 0.001, 0.013],
      ],
      56,
    )
  }
  pose(crouch: number, spread: number, reach: number, tuck: number, beat: number, turn = 0) {
    const wave = Math.sin(beat)
    this.chest.rotation.set(
      -0.13 - crouch * 0.574 + spread * 0.27 + 0.029 * wave,
      turn * 0.38,
      0.04 * wave - 0.084 * crouch,
    )
    this.head.rotation.set(
      0.04 + crouch * 0.52 - spread * 0.22 + reach * 0.49 + 0.041 * wave,
      turn + 0.16 * wave,
      0.08 * wave - 0.14 * crouch,
      'YXZ',
    )
    for (const side of this.sides) side.pose(this.chest, crouch, spread, reach, tuck, wave * side.s * (1 - crouch))
  }
}
