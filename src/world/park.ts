import * as T from 'three'
import { random, solid, type Block } from './plan'
import { createFoliage, trunk } from '../street/props'
import { Batch as Instances, surface } from '../street/model'
import { Batch } from './batch'
import { Lighting } from '../render/light'
import type { Solid } from '../physics'

export const insidePark = (b: Block) => b.i >= -2 && b.i < 2 && b.j < -18
const w = 664,
  d = 1834,
  cx = w / 2,
  cz = 2436
const water = [
  [21, -1856, 152, 94],
  [-39, -2602, 227, 185],
  [125, -3135, 71, 117],
]
const clear = [
  [5, -2131, 138, 120],
  [57, -2951, 121, 106],
  [-192, -1694, 67, 56],
]
const trail = (z: number) => 258 + 31 * Math.sin(z * 0.015) - 9 * Math.cos(z * 0.021)
const ring = (z: number) => -247 + 22 * Math.sin(z * 0.024) + 34 * Math.cos(z * 0.012)
function lake(t: number) {
  return 1 + 0.104 * Math.cos(3 * t) + 0.09 * Math.sin(5 * t) + 0.045 * Math.sin(9 * t)
}

export function inLake(eye: T.Vector3) {
  if (eye.y > 1.701 || eye.z > -1519 || Math.abs(eye.x) > 332) return false
  return water.some(([x, z, a, b]) => {
    const dx = (eye.x - x) / a,
      dz = (eye.z - z) / b
    return Math.hypot(dx, dz) < lake(Math.atan2(dz, dx))
  })
}

export class Park {
  group = new T.Group()
  private stands: { z: number; trees: T.InstancedMesh; leaves: T.InstancedMesh }[] = []
  update(eye: T.Vector3) {
    this.group.visible = eye.z < 520
    if (!this.group.visible) return
    for (const { z, trees, leaves } of this.stands) {
      const distance = Math.hypot(Math.max(Math.abs(eye.x) - 332, 0), eye.z - z, eye.y)
      trees.visible = distance < 510
      leaves.visible = distance < 2180
      leaves.castShadow = distance < 870
      // Keep the same crowns, sampling fewer of the crossed leaf sprays at range.
      leaves.geometry.setDrawRange(0, (distance < 460 ? 26 : distance < 1010 ? 15 : 9) * 6)
    }
  }
  constructor(scene: T.Scene, light: Lighting, solids: Solid[]) {
    const root = this.group
    root.name = 'Central Park'
    const { ctx, texture } = surface(1024, 3072),
      r = random(735)
    ctx.scale(1024 / w, 3072 / d)
    ctx.translate(cx, d / 2 + cz)
    ctx.fillStyle = '#75884d'
    ctx.fillRect(-cx, -3353, w, d)
    for (let i = 0; i < 26000; i++) {
      const x = r() * w - cx,
        z = -1519 - r() * d
      ctx.fillStyle = r() < 0.5 ? '#b3a05121' : '#284d351a'
      ctx.beginPath()
      ctx.ellipse(x, z, 2 + 17 * r(), 3 + 16 * r(), r() * 3, 0, 6.29)
      ctx.fill()
    }
    function path(start: number, end: number, get: (p: number) => number[], radius: number) {
      ctx.beginPath()
      for (let i = start; i <= end; i += 1) {
        const [x, y] = get(i)
        ctx.lineTo(x, y)
      }
      ctx.lineWidth = radius + 1.25
      ctx.strokeStyle = '#656d48'
      ctx.stroke()
      ctx.lineWidth = radius
      ctx.strokeStyle = radius > 6 ? '#a5957f' : '#b8a785'
      ctx.stroke()
    }
    ctx.strokeStyle = '#aca895'
    ctx.lineWidth = 6
    ctx.strokeRect(-329, -3350, 658, 1828)
    for (const [x, z, a, b] of clear) {
      ctx.fillStyle = '#879551'
      ctx.beginPath()
      ctx.ellipse(x, z, a, b, 0, 0, Math.PI * 2)
      ctx.fill()
      path(0, 360, (i) => [x + (a + 6) * Math.cos(i * 0.01746), z + (b + 6) * Math.sin(i * 0.01746)], 4)
    }
    for (let j = 0; j < 9; j++) {
      const p = -1600 - j * 197
      path(
        -332,
        332,
        (i) => [i, p + 36 * Math.sin(i * 0.018 + j) + 10 * Math.cos(i * 0.039 - j)],
        j % 3 === 0 ? 9 : 4,
      )
      path(0, 185, (i) => [140 * Math.cos(j + i * 0.006), p - i], 4)
    }
    path(-3353, -1519, (z) => [trail(z), z], 7)
    path(-3353, -1519, (z) => [ring(z), z], 6)
    for (const [x, z, a, b] of water) {
      const shore = (i: number, f = 0) => {
        const t = (i * Math.PI) / 180
        return [x + (a * lake(t) + f) * Math.cos(t), z + (b * lake(t) + f) * Math.sin(t)]
      }
      path(0, 360, (i) => shore(i, 8), 4.8)
      const shape = new T.Shape()
      for (let i = 0; i <= 360; i += 2) {
        const [sx, sz] = shore(i)
        if (i === 0) shape.moveTo(sx, -sz)
        else shape.lineTo(sx, -sz)
      }
      const mat = new T.MeshStandardMaterial({ color: 0x296066, roughness: 0.25, metalness: 0.12 })
      mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, {
          sky: light.uniforms.panorama,
          t: light.uniforms.clockTime,
          dark: light.uniforms.night,
        })
        s.fragmentShader =
          'uniform sampler2D sky;uniform float t,dark;\n' +
          s.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
          vec3 v=inverseTransformDirection(-normalize(vViewPosition),viewMatrix);
          vec2 p=(cameraPosition-inverseTransformDirection(vViewPosition,viewMatrix)*length(vViewPosition)).xz;
          vec3 ref=reflect(v,vec3(0.,1.,0.));
          ref.y+=.017*sin(p.x*7.+p.y*14.+t*3.)+.028*cos(p.x*.84+t+p.y*5.);
          vec3 env=texture2D(sky,vec2(.5+atan(ref.x,-ref.z)*.159,.5+asin(clamp(ref.y,-1.,1.))*.318)).rgb;
          outgoingLight+=min(vec3(2.),env)*(.08+.3*pow(1.-abs(v.y),4.))*(1.-dark*.97);
          #include <opaque_fragment>
        `,
          )
      }
      const mesh = new T.Mesh(new T.ShapeGeometry(shape), mat)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.y = 0.205
      mesh.receiveShadow = true
      root.add(mesh)
    }
    const trunked = new Instances(root, 'park trunks', trunk(), 8400)
    const canopy = createFoliage(root, light.uniforms.clockTime, 8400)
    root.remove(trunked.mesh, canopy.mesh)
    const strips = Array.from({ length: 8 }, (_, i) => {
      const trees = new Instances(root, 'grove', trunked.mesh.geometry, 1930, trunked.mesh.material as T.Material)
      const leaves = new Instances(
        root,
        'grove leaves',
        canopy.mesh.geometry.clone(),
        1930,
        canopy.mesh.material as T.Material,
      )
      this.stands.push({ z: -3353 + (d * (i + 0.5)) / 8, trees: trees.mesh, leaves: leaves.mesh })
      return { trees, leaves }
    })
    const green = [0x60813b, 0x557131, 0x90a249, 0x8e9536, 0x78903b, 0x466329, 0xa6a653, 0x456439]
    const b = new Batch()
    const centers = Array.from({ length: 340 }, () => [r() * 634 - 317, -1530 - r() * 1805])
    for (let i = 0; i < 10600; i++) {
      const pt = centers[i % centers.length]
      const x = pt[0] + 72 * (r() - 0.5),
        z = pt[1] + 93 * (r() - 0.5)
      if (Math.abs(x) > 319 || z < -3343 || z > -1530 || Math.abs(x - trail(z)) < 7 || Math.abs(x - ring(z)) < 7)
        continue
      if (clear.some(([u, v, a, h]) => Math.hypot((u - x) / (a + 6), (v - z) / (h + 6)) < 1)) continue
      if (
        water.some(
          ([u, v, a, h]) =>
            Math.hypot((x - u) / (a + 11), (z - v) / (h + 11)) < lake(Math.atan2((z - v) / h, (x - u) / a)),
        )
      )
        continue
      const scale = 1.1 + 1.76 * r()
      const strip = strips[Math.floor(((z + 3353) * 8) / d)]
      strip.trees.at(x, 0.16, z, x, scale)
      strip.leaves.at(x, 0.16, z, z, scale, scale, scale, green[Math.floor(r() * green.length)])
      ctx.beginPath()
      ctx.ellipse(x, z, scale * 2.3, scale * 2.4, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#21361e6e'
      ctx.fill()
    }
    for (const strip of strips) {
      strip.trees.end()
      strip.leaves.end()
      strip.trees.mesh.frustumCulled = strip.leaves.mesh.frustumCulled = true
    }
    const floor = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: texture }))
    floor.rotation.x = -Math.PI / 2
    floor.position.set(0, 0.157, -cz)
    floor.receiveShadow = true
    root.add(floor)
    // Terrace, masonry arches and belvedere towers give the open park occasional anchors.
    for (const [x, z] of [
      [42, -1742],
      [-81, -2312],
      [74, -2852],
      [-126, -3093],
    ]) {
      const stone = 0xb3a48b
      b.put(x, 2, z, 32, 4, 15, stone)
      solid(solids, x, 0, z, 32, 4, 15, 'stone')
      for (const u of [-11, 11]) {
        b.put(x + u, 11, z, 7, 14, 8, stone)
        b.put(x + u, 18.25, z, 8, 0.5, 9, 0xcab59e)
        b.put(x + u, 22, z, 9, 7, 10, 0x56756b, 2)
        solid(solids, x + u, 4, z, 7, 14, 8, 'stone')
        for (const s of [-1, 1])
          for (let j = 0; j < 3; j++) b.put(x + u, 7 + j * 3.39, z + 4 * s, 1.4, 2.1, 0.21, 0x272d32)
      }
      b.put(x, 12, z, 18, 1, 6, stone)
      solid(solids, x, 11.5, z, 18, 1, 6, 'stone')
    }
    b.finish(root)
    scene.add(root)
  }
}
