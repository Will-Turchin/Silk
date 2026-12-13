import * as T from 'three'
import { A, B, Block, key, random, surface } from './model'

/** One continuous atlas in metres. Shared edges follow the lane directions, never a painted line. */
function cityMap() {
  const { ctx: c, texture } = surface(2048, 1024),
    r = random(61982)
  c.scale(2048 / A, 1024 / B)
  c.translate(12, 7)
  function fill(color: string, x: number, z: number, w: number, d: number) {
    c.fillStyle = color
    c.fillRect(x, z, w, d)
  }
  function line(color: string, width: number, x: number, z: number, ex: number, ez: number) {
    c.lineWidth = width
    c.strokeStyle = color
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(ex, ez)
    c.stroke()
  }
  fill('#575659', -12, -7, A, B)
  for (let i = 0; i < 1900; i++) {
    const cross = r() > 0.5,
      x = cross ? r() * A - 12 : r() * 24 - 12,
      z = cross ? r() * 14 - 7 : r() * B - 7
    const size = 0.12 + r() ** 4 * 1.2
    fill(r() > 0.5 ? '#ffffff06' : '#130d0a0d', x, z, cross ? 5 * r() : size, cross ? size : 5 * r())
    if (i % 10 === 0) {
      let px = x,
        pz = z
      for (let j = 0; j < 5; j++) {
        const ex = px + r() - 0.42,
          ez = pz + r() - 0.6
        line('#231c1d50', 0.076, px, pz, ex, ez)
        px = ex
        pz = ez
      }
    }
  }
  for (const sign of [-1, 1]) {
    // Wheel-worn paths, painted dividers, and green cycle lanes.
    for (let i = 0; i < 18; i++) {
      const offset = (r() - 0.5) * 1.03
      for (const lane of [1.83, 5.49])
        for (const tire of [-0.76, 0.76]) {
          fill('#170d0906', sign * lane + tire + offset, -7, 0.4, B)
        }
      for (const tire of [-0.81, 0.81]) fill('#170d0907', -12, sign * 2.12 + tire + offset, A, 0.5)
    }
    fill('#eac580', sign * 0.17 - 0.06, 12, 0.12, B - 24)
    fill('#eac580', 17, sign * 0.17 - 0.06, A - 34, 0.12)
    fill('#486959', sign * 8.36 - 0.87, 12, 1.74, B - 24)
    for (const stripe of [7.45, 9.31]) fill('#e7dfca', sign * stripe - 0.062, 12, 0.124, B - 24)
    fill('#e3ddd1', 17, sign * 4.44 - 0.064, A - 34, 0.128)
    for (let z = 15; z < B - 14; z += 6) fill('#f5f1e6', 3.66 * sign - 0.075, z, 0.15, 2.7)
    for (let z = 14; z < B - 12; z += 6.2) fill('#e3ddd1', sign * 9.9 - 0.66, z, 1.32, 0.1)
    for (let x = 20; x < A - 17; x += 6.2) fill('#e3ddd1', x, sign * 5.14 - 0.72, 0.1, 1.44)
    for (let i = 0; i < 27; i++) fill('#e3e0d6', -11.9 + i * 0.885, sign === 1 ? 7.65 : B - 10.95, 0.46, 3.3)
    for (let i = 0; i < 16; i++) fill('#e3e0d6', sign === 1 ? 12.58 : A - 15.9, -6.9 + i * 0.87, 3.32, 0.44)
    fill('#eee9dc', sign === 1 ? 0.3 : -9.37, sign === 1 ? 12 : B - 12.38, 9.07, 0.38)
    fill('#eee9dc', sign === 1 ? 17 : A - 17.4, sign === 1 ? -4.44 : 0.25, 0.4, 4.19)
    for (const lane of [1.83, 5.49]) {
      c.save()
      c.translate(sign * lane, sign === 1 ? 20 : B - 20)
      if (sign < 0) c.rotate(Math.PI)
      fill('#f0eada', -0.15, -1, 0.3, 3.3)
      c.fillStyle = '#f0eada'
      c.beginPath()
      c.moveTo(0, -2.5)
      c.lineTo(-0.74, -0.6)
      c.lineTo(0.74, -0.6)
      c.fill()
      if (lane > 4) {
        fill('#f0eada', 0.1, 0.41, 0.9, 0.3)
        c.beginPath()
        c.moveTo(1.55, 0.56)
        c.lineTo(0.82, 0.04)
        c.lineTo(0.82, 1.08)
        c.fill()
      }
      c.restore()
    }
    for (const z of [22, 60]) {
      c.save()
      c.translate(sign * 8.36, z)
      if (sign < 0) c.rotate(Math.PI)
      for (const d of [-0.55, 0.55]) {
        c.strokeStyle = '#ecebdb'
        c.lineWidth = 0.11
        c.beginPath()
        c.arc(0, d, 0.38, 0, Math.PI * 2)
        c.stroke()
      }
      line('#eee9dc', 0.12, 0, -0.55, 0, 0.55)
      line('#eee9dc', 0.12, -0.45, -1.1, 0, -1.63)
      line('#eee9dc', 0.12, 0.45, -1.1, 0, -1.63)
      c.restore()
    }
  }
  // Sidewalk poured slabs, warm stone edging, gutters and storm drains.
  fill('#767575', 12, 7, 148, 70)
  for (let i = 0; i < 74; i++)
    for (let j = 0; j < 35; j++) {
      if (i >= 3 && i < 71 && j >= 3 && j < 32) continue
      const q = 157 + Math.round(r() * 25)
      fill('rgb(' + q + ',' + (q - 2) + ',' + (q - 7) + ')', 12.035 + i * 2, 7.035 + j * 2, 1.93, 1.93)
    }
  for (const s of [0, 1]) {
    fill('#c7bfb1', 12, s ? 76.7 : 7, 148, 0.3)
    fill('#c7bfb1', s ? 159.7 : 12, 7, 0.3, 70)
    fill('#23191495', 12, s ? 77 : 6.75, 148, 0.25)
    fill('#23191495', s ? 160 : 11.75, 7, 0.25, 70)
    for (const x of [12.58, A - 15.9]) {
      fill('#dab26e', x, s ? 75.94 : 7.48, 3.32, 0.58)
      fill('#dab26e', s ? 159 : 12.47, x === 12.58 ? 7.65 : B - 10.95, 0.58, 3.3)
    }
    for (let i = 0; i < 8; i++) {
      const x = s ? 159.4 : 12.28,
        z = s ? 76.39 : 7.28
      fill('#28272a', x, 13.22 + i * 0.12, 0.66, 0.08)
      fill('#28272a', 26 + i * 0.12, z, 0.08, 0.66)
    }
    for (const d of [24, 46, 65]) {
      const x = s ? 159.1 : 12.91
      fill('#5a554d', x - 0.7, d - 1, 1.4, 2)
      for (let i = 0; i < 12; i++) fill('#342922', x - 0.64, d - 0.86 + i * 0.16, 1.28, 0.095)
    }
  }
  for (const [x, z] of [
    [3.3, 34],
    [8.3, 69],
    [68, 2.7],
    [113, -2.9],
  ]) {
    c.fillStyle = '#272327'
    c.beginPath()
    c.arc(x, z, 0.53, 0, Math.PI * 2)
    c.fill()
    for (let d = -0.3; d < 0.32; d += 0.11) fill('#665d53', x - 0.34, z + d, 0.68, 0.05)
  }
  // Service lane with darkened edges, concrete patches and grated channels.
  for (let x = 17; x < 154; x += 2.5) {
    const grey = 94 + Math.floor(27 * r())
    fill('rgb(' + grey + ',' + (grey - 2) + ',' + (grey - 4) + ')', x, 39, 2.45, 6)
    for (let i = 0; i < 25; i++) {
      const a = x + r() * 2,
        z = 39 + r() * 5.8
      line('#1a15141b', 0.08, a, z, a + r() * 0.73, z + r() * 0.29)
    }
  }
  for (let x = 23; x < 154; x += 14) {
    fill('#2b2927', x, 41.63, 1.3, 0.74)
    for (let d = 0; d < 1.27; d += 0.15) fill('#605d59', x + d, 41.67, 0.073, 0.66)
  }
  for (let i = 0; i < 12; i++) {
    fill('#14131210', 17, 39, 138, 1.35 - i * 0.1)
    fill('#14131210', 17, 43.65 + i * 0.1, 138, 1.35 - i * 0.1)
  }
  const data = c.getImageData(0, 0, 2048, 1024),
    pixels = data.data
  for (let i = 0; i < pixels.length; i += 4) {
    const worn = pixels[i] > 200 && r() > 0.86
    const dirt = (r() + r() - 1) * 11 - (worn ? 43 : 0)
    pixels[i] += dirt
    pixels[i + 1] += dirt
    pixels[i + 2] += dirt
  }
  c.putImageData(data, 0, 0)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  return texture
}

function tile() {
  const p: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    colors: number[] = []
  function quad(x: number, z: number, x2: number, z2: number, y: number, h = y, shade = 1) {
    const i = p.length / 3
    if (h === y) {
      p.push(x, y, z, x, y, z2, x2, y, z2, x2, y, z)
      uv.push(
        (x + 12) / A,
        1 - (z + 7) / B,
        (x + 12) / A,
        1 - (z2 + 7) / B,
        (x2 + 12) / A,
        1 - (z2 + 7) / B,
        (x2 + 12) / A,
        1 - (z + 7) / B,
      )
    } else {
      p.push(x, y, z, x, h, z, x2, h, z2, x2, y, z2)
      uv.push(0.16, 0.8, 0.16, 0.79, 0.17, 0.79, 0.17, 0.8)
    }
    for (let a = 0; a < 4; a++) colors.push(shade, shade, shade)
    index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const ground = 0.016,
    curb = 0.126
  quad(-12, -7, 12, 77, ground)
  quad(12, -7, 160, 7, ground)
  quad(12, 7, 160, 13, curb)
  quad(12, 71, 160, 77, curb)
  quad(12, 13, 18, 71, curb)
  quad(154, 13, 160, 71, curb)
  quad(18, 13, 154, 71, ground, ground, 0.88)
  quad(12, 7, 160, 7, ground, curb, 0.64)
  quad(160, 7, 160, 77, ground, curb, 0.64)
  quad(160, 77, 12, 77, ground, curb, 0.64)
  quad(12, 77, 12, 7, ground, curb, 0.64)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function pave(scene: T.Scene, blocks: Block[]) {
  const map = cityMap()
  const mat = new T.MeshLambertMaterial({ map, vertexColors: true })
  const count = 512,
    noise = new Uint8Array(count * count),
    rng = random(853)
  for (let i = 0; i < noise.length; i++) noise[i] = rng() * 255
  const grain = new T.DataTexture(noise, count, count, T.RedFormat)
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.magFilter = T.LinearFilter
  grain.minFilter = T.LinearMipMapLinearFilter
  grain.generateMipmaps = true
  grain.needsUpdate = true
  const uniforms = { gravel: { value: grain }, rainLevel: { value: 0 }, dusk: { value: 0 } }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader =
      'uniform sampler2D gravel; uniform float rainLevel, dusk;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec2 metres=vMapUv*vec2(172.,84.);
        float fines=texture2D(gravel,metres*.234).r-.5;
        float grit=texture2D(gravel,metres*.053).r-.5;
        float wear=texture2D(gravel,metres*.00247).r;
        float street=1.-step(24.,metres.x)*step(14.,84.-metres.y);
        float wet=rainLevel*smoothstep(.14,.97,wear+.46*grit);
        diffuseColor.rgb *= (1.+fines*.54+grit*.22+(wear-.5)*.14)*(1.-wet*.34);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float roadSky=smoothstep(.67,.94,r.y+fines*.12);
        vec3 gloss=mix(vec3(.175,.245,.34),vec3(.81,.83,.89),roadSky);
        float fresnel=pow(max(0.,1.-r.y),3.);
        outgoingLight+=gloss*(.047*fresnel+wet*(.045+.378*fresnel))*(1.-dusk*.67);
        // Shop light spills a few metres onto the sidewalk, strongest at doorways.
        vec2 curb=abs(mod(metres-vec2(98.,35.),vec2(172.,84.))-vec2(86.,42.));
        float shops=smoothstep(11.,17.,curb.x)*smoothstep(6.,11.,curb.y);
        float frontage=.55+.45*sin(metres.x*.973+metres.y*1.356);
        outgoingLight+=shops*frontage*vec3(.11,.046,.09)*dusk;
        vec3 sign=mix(vec3(.025,.38,.95),vec3(.95,.03,.21),smoothstep(.2,.7,fract(metres.x*.013+metres.y*.041)));
        float neon=smoothstep(.08,.94,wear+.56*grit+.18*fines);
        outgoingLight+=dusk*(sign*neon*(.052+.26*fresnel)+vec3(.006,.016,.056));
        #include <opaque_fragment>
      `,
        )
  }
  const geo = tile()
  const groups = new Map<number, Block[]>()
  for (const b of blocks) {
    const id = key(Math.floor(b.i / 5), Math.floor(b.j / 9))
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id)!.push(b)
  }
  for (const group of groups.values()) {
    const mesh = new T.InstancedMesh(geo, mat, group.length)
    mesh.name = 'Street / avenues'
    for (const [index, b] of group.entries())
      mesh.setMatrixAt(index, new T.Matrix4().makeTranslation(b.i * A, 0, b.j * B))
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  return uniforms
}
