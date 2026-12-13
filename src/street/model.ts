import * as T from 'three'

export interface Block {
  i: number
  j: number
  park: boolean
  lots?: { x: number; z: number; w: number; d: number; seed: number }[]
}
export const A = 172,
  B = 84
// Only the transverse links that enter the continuous park are closed.
// A lane is addressed by the grid node at its west or north end.
export const inPark = (i: number, j: number) => i >= -2 && i < 2 && j >= -40 && j < -18
export const avenue = (i: number, j: number) => i === -2 || !inPark(i, j)
export const transverse = (i: number, j: number) => j === -40 || !inPark(i, j)
export const junction = (i: number, j: number) => avenue(i, j) || (transverse(i, j) && j !== -40)
export const key = (i: number, j: number) => i * 32768 + j
export const clamp = (a: number) => Math.max(0, Math.min(1, a))
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    let n = seed ^ (seed >>> 16)
    n = Math.imul(n, 0x7feb352d)
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296
  }
}
export function surface(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return { ctx, texture }
}

const base = new T.BoxGeometry(),
  col = new T.Color(),
  mat = new T.Matrix4(),
  nor = new T.Matrix3(),
  v = new T.Vector3()
const white = 0xffffff // marks vertices whose albedo comes from per-instance paint
const vessel = new Map<string, T.BufferGeometry>()
export class Shape {
  p: number[] = []
  n: number[] = []
  c: number[] = []
  uv: number[] = []
  idx: number[] = []
  add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color = white,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    const { position, normal, uv } = g.attributes
    const offset = this.p.length / 3
    mat
      .makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ'))
      .scale(v.set(sx, sy, sz))
      .setPosition(x, y, z)
    nor.getNormalMatrix(mat)
    col.setHex(color)
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(mat)
      this.p.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyMatrix3(nor).normalize()
      this.n.push(v.x, v.y, v.z)
      this.c.push(col.r, col.g, col.b)
      this.uv.push(uv.getX(i), uv.getY(i))
    }
    const index = g.index
    if (index) for (let i = 0; i < index.count; i++) this.idx.push(offset + index.getX(i))
    else for (let i = 0; i < position.count; i++) this.idx.push(offset + i)
    return this
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color = white, yaw = 0, pitch = 0, roll = 0) {
    return this.add(base, x, y, z, w, h, d, color, yaw, pitch, roll)
  }
  cyl(x: number, y: number, z: number, r: number, h: number, color = white, rt = r, n = 8, pitch = 0, roll = 0) {
    const id = rt / r + '_' + n
    let g = vessel.get(id)
    if (!g) {
      g = new T.CylinderGeometry(rt / r, 1, 1, n)
      vessel.set(id, g)
    }
    return this.add(g, x, y, z, r, h, r, color, 0, pitch, roll)
  }
  // Trapezoidal car cabins, shoulders and masonry caps.
  taper(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wt: number,
    dt: number,
    dz: number,
    color = white,
  ) {
    const g = base.clone(),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) p.setXYZ(i, (p.getX(i) * wt) / w, p.getY(i), (p.getZ(i) * dt) / d + dz / d)
    }
    g.computeVertexNormals()
    return this.add(g, x, y, z, w, h, d, color)
  }
  make() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    return g.setIndex(this.idx)
  }
}
export function paintMaterial(night: { value: number }) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.31, metalness: 0.19 })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = night
    shader.vertexShader =
      'varying vec2 finish;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
      #include <color_vertex>
      if(color.r<.999) vColor.xyz=color;
      finish=vec2(step(.999,color.r), 1.-step(.004,abs(color.r-.03560)+abs(color.b-.08022)));
    `,
      )
    // A local environment approximation for lacquer and glass. The skyline
    // and room grid move with the reflection vector; wheel rubber stays matte.
    shader.fragmentShader =
      'varying vec2 finish; uniform float dusk;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 viewRay=normalize(-vViewPosition);
      vec3 probe=inverseTransformDirection(reflect(viewRay,normal),viewMatrix);
      float facing=pow(1.-clamp(dot(-viewRay,normal),.0,1.),3.);
      float azimuth=atan(probe.z,probe.x);
      vec2 rooms=vec2(azimuth*31.,probe.y*26.);
      float lit=step(.14,fract(rooms.x))*step(.165,fract(rooms.y));
      float floorGlow=fract(sin(dot(floor(rooms),vec2(17.2,91.9)))*314.81);
      float high=sin(floor(azimuth*3.2)*21.)*.163+.53;
      vec3 skyline=mix(vec3(.11,.128,.147),vec3(.71,.794,.938),smoothstep(high-.048,high+.045,probe.y));
      skyline+=lit*mix(vec3(.05,.068,.08),vec3(.53,.307,.104),dusk)*step(.55,floorGlow);
      skyline*=mix(.26,1.,smoothstep(-.49,.04,probe.y))*(1.-dusk*.65);
      float coat=finish.x*(.058+facing*.18)+finish.y*(.161+facing*.37);
      outgoingLight+=skyline*coat;
      #include <opaque_fragment>
    `,
      )
  }
  return m
}
const solid = new T.MeshLambertMaterial({ vertexColors: true })
const m = new T.Matrix4()
export class Batch {
  mesh: T.InstancedMesh
  constructor(
    scene: T.Object3D,
    name: string,
    geometry: T.BufferGeometry,
    readonly limit: number,
    material: T.Material = solid,
    cast = true,
    receive = true,
  ) {
    const mesh = (this.mesh = new T.InstancedMesh(geometry, material, limit))
    mesh.name = 'Street / ' + name
    mesh.frustumCulled = false
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    scene.add(mesh)
  }
  begin() {
    this.mesh.count = 0
  }
  at(x: number, y: number, z: number, a = 0, sx = 1, sy = sx, sz = sx, color?: number, spin = 0) {
    const id = this.mesh.count
    if (id >= this.limit) return
    const c = Math.cos(a),
      s = Math.sin(a)
    if (spin) {
      mat.makeRotationX(spin)
      m.makeRotationY(a)
        .multiply(mat)
        .scale(v.set(sx, sy, sz))
        .setPosition(x, y, z)
    } else m.set(c * sx, 0, s * sz, x, 0, sy, 0, y, -s * sx, 0, c * sz, z, 0, 0, 0, 1)
    this.mesh.setMatrixAt(id, m)
    if (color !== undefined) this.mesh.setColorAt(id, col.setHex(color))
    this.mesh.count++
  }
  end() {
    const { instanceMatrix, instanceColor, count } = this.mesh
    this.mesh.visible = count > 0
    if (!count) return
    instanceMatrix.clearUpdateRanges()
    instanceMatrix.addUpdateRange(0, 16 * count)
    instanceMatrix.needsUpdate = true
    if (instanceColor) {
      instanceColor.clearUpdateRanges()
      instanceColor.addUpdateRange(0, 3 * count)
      instanceColor.needsUpdate = true
    }
  }
}
export function shadowMap(illuminate = false) {
  const { ctx, texture } = surface(64, 64)
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  const rgb = illuminate ? '#ffffff' : '#080808'
  g.addColorStop(0, rgb + 'cc')
  g.addColorStop(0.65, rgb + (illuminate ? '3a' : '89'))
  g.addColorStop(1, rgb + '00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return texture
}
