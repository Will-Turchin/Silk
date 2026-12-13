import * as T from 'three'

const shapes = [
  new T.BoxGeometry(),
  new T.CylinderGeometry(0.5, 0.5, 1, 14),
  new T.ConeGeometry(0.5, 1, 18),
  new T.IcosahedronGeometry(0.5, 1),
]
const mat = new T.MeshStandardMaterial({ roughness: 0.72 })
const basis = new T.Matrix4(),
  quat = new T.Quaternion(),
  eul = new T.Euler(),
  point = new T.Vector3(),
  unit = new T.Vector3(),
  yAxis = new T.Vector3(0, 1, 0),
  tint = new T.Color()

// Bake one GPU instance stream for each shared primitive in a detail cell.
export class Batch {
  private items = shapes.map(() => new Float32Array(17 * 32))
  private lengths = shapes.map(() => 0)

  reset() {
    this.lengths.fill(0)
  }
  put(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    shape = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    quat.setFromEuler(eul.set(rx, ry, rz))
    this.emit(x, y, z, w, h, d, color, shape)
  }
  private emit(x: number, y: number, z: number, w: number, h: number, d: number, color: number, shape: number) {
    basis.compose(point.set(x, y, z), quat, unit.set(w, h, d))
    const index = this.lengths[shape]
    let buffer = this.items[shape]
    if (index === buffer.length) {
      const grown = new Float32Array(index * 2)
      grown.set(buffer)
      this.items[shape] = buffer = grown
    }
    basis.toArray(buffer, index)
    buffer[index + 16] = color
    this.lengths[shape] += 17
  }
  rod(x: number, y: number, z: number, X: number, Y: number, Z: number, r: number, color: number) {
    unit.set(X - x, Y - y, Z - z)
    const len = unit.length()
    quat.setFromUnitVectors(yAxis, unit.normalize())
    this.emit((x + X) / 2, (y + Y) / 2, (z + Z) / 2, r, len, r, color, 0)
  }
  tree(x: number, y: number, z: number, h: number, r: () => number) {
    this.put(x, y + h * 0.27, z, 0.27, h * 0.54, 0.27, 0x594940, 1)
    for (let i = 0; i < 5; i++) {
      const q = i * 1.57
      const radius = i === 4 ? 0 : h * 0.19
      const tx = x + Math.sin(q) * radius,
        tz = z + Math.cos(q) * radius,
        ty = y + h * (0.62 + r() * 0.13 + (i === 4 ? 0.18 : 0))
      this.rod(x, y + h * 0.28, z, tx, ty, tz, 0.12, 0x54463c)
      this.put(
        tx,
        ty,
        tz,
        h * 0.44,
        h * 0.46,
        h * 0.48,
        [0x486343, 0x6b813d, 0x7d8a44, 0x556a3a, 0x85904e][Math.floor(r() * 5)],
        3,
        r(),
        r(),
        r(),
      )
    }
  }
  finish(group: T.Group, shadows = true, material: T.Material = mat) {
    this.items.forEach((items, s) => {
      const used = this.lengths[s]
      if (used === 0) return
      const mesh = new T.InstancedMesh(shapes[s], material, used / 17)
      let j = 0
      for (let i = 0; i < used; i += 17) {
        mesh.setMatrixAt(j, basis.fromArray(items, i))
        mesh.setColorAt(j++, tint.set(items[i + 16]))
      }
      mesh.castShadow = shadows
      mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      group.add(mesh)
    })
  }
}
export function disposeGroup(group: T.Group) {
  group.removeFromParent()
  group.traverse((n) => {
    if (n instanceof T.InstancedMesh) n.dispose()
  })
}
