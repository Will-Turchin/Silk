import * as T from 'three'
import { Batch } from './batch'
import { random, solid, Style, type Block, type Lot } from './plan'
import type { Solid } from '../physics'
import type { Lighting } from '../render/light'

const brands = [
  ['LUMEN', 'NIGHT  /  VISION', '#182572', '#00edeb'],
  ['ORBIT', 'NEW YORK   •   24 HRS', '#cb171f', '#ff6723'],
  ['VELO', 'R U N    T H E    C I T Y', '#e75e13', '#fa264e'],
  ['ECHO', 'LIVE ON BROADWAY', '#69209b', '#ed4399'],
  ['INDEX', 'THE FALL COLLECTION', '#120f16', '#14222d'],
  ['FORM', 'MODERN LIVING', '#034495', '#4f91f2'],
  ['CITRUS', '100%  FRESH', '#04704d', '#f7b614'],
  ['ASTRA', 'ON STAGE TONIGHT', '#c50033', '#6214e4'],
  ['TRACE', 'S T U D I O   N Y C', '#141414', '#989283'],
  ['WAVE', 'FM     93.7', '#0557a4', '#04affc'],
  ['NORTH', 'EXPLORER SERIES', '#143431', '#8f7335'],
  ['MUSE', 'B R O A D W A Y', '#803b75', '#f12c13'],
]
function atlas() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1536
  const c = canvas.getContext('2d')!
  for (let i = 0; i < 12; i++) {
    const [word, tag, col, accent] = brands[i]
    c.save()
    c.translate((i % 4) * 512, Math.floor(i / 4) * 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    const fill = c.createLinearGradient(304, 0, 186, 512)
    fill.addColorStop(0, col)
    fill.addColorStop(1, accent)
    c.fillStyle = fill
    c.fillRect(0, 0, 512, 512)
    c.strokeStyle = '#ffffff99'
    if (i % 3 === 0) {
      for (let n = 0; n < 27; n++) {
        c.lineWidth = 1 + n * 0.13
        c.beginPath()
        c.ellipse(270 + 3 * n, 180 + n * 5, 285 - 5 * n, 215 - 5 * n, 0.082 * n, 0, 2 * Math.PI)
        c.stroke()
      }
    } else if (i % 3 === 1) {
      c.fillStyle = '#ffffff23'
      c.beginPath()
      c.arc(90, 60, 300, 0, 6.29)
      c.fill()
      c.fillStyle = '#ffffff30'
      c.beginPath()
      c.arc(90, 60, 194, 0, 6.29)
      c.fill()
      for (let n = 0; n < 4; n++) c.fillRect(0, 447 + n * 11, 512, 6 - n)
    } else {
      for (let n = 0; n < 19; n++) {
        c.fillStyle = n % 2 ? '#e8f5ff32' : '#11132628'
        c.beginPath()
        c.moveTo(n * 70 - 512, 512)
        c.lineTo(n * 45, 0)
        c.lineTo(n * 45 + 34, 0)
        c.closePath()
        c.fill()
      }
    }
    c.textAlign = 'center'
    c.font = i % 2 ? 'italic bold 119px Arial' : 'bold 105px Georgia'
    c.fillStyle = 'white'
    c.shadowColor = '#170e1566'
    c.shadowBlur = 17
    c.fillText(word, 255, i % 2 ? 291 : 332, 450)
    c.font = 'bold 24px Arial'
    c.fillText(tag, 256, i % 2 ? 347 : 390, 429)
    c.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function signs(scene: T.Scene, light: Lighting, blocks: Block[], solids: Solid[]) {
  const frame = new Batch()
  const positions: T.Matrix4[] = [],
    tiles: number[] = []
  let index = 0
  const r = random(55398)
  function board(x: number, y: number, z: number, angle: number, w: number, h: number) {
    const nx = Math.sin(angle),
      nz = Math.cos(angle)
    const bw = Math.abs(nx) > 0.5 ? 0.69 : w + 0.48,
      bd = Math.abs(nx) > 0.5 ? w + 0.48 : 0.69
    // Both physical frame and panel face sit directly on the supporting facade.
    frame.put(x + nx * 0.34, y + h / 2, z + nz * 0.34, bw, h + 0.48, bd, 0x20232b)
    solid(solids, x + nx * 0.34, y - 0.24, z + nz * 0.34, bw, h + 0.48, bd, 'metal')
    positions.push(
      new T.Matrix4()
        .makeRotationY(angle)
        .scale(new T.Vector3(w, h, 1))
        .setPosition(x + nx * 0.71, y + h * 0.5, z + nz * 0.71),
    )
    tiles.push((index * 7 + 3) % 12)
    index++
  }
  for (const b of blocks) {
    if (![-1, 0].includes(b.i) || b.j < 1 || b.j > 5) continue
    const s = b.i < 0 ? 1 : -1
    for (const lot of b.lots) {
      const { x, z, w, d, h } = lot
      if (Math.abs(x) - w / 2 < 21) {
        const col = Math.round(d / 17)
        for (let j = 0; j < col; j++) {
          let y = 6 + 1.3 * r()
          const limit = Math.min(72, h + 1)
          for (let i = 0; i < 3 && limit - y > 6; i++) {
            const panelH = Math.min(10 + r() * 20, limit - y)
            const support = lot.tiers.find((t) => t.y + t.h > y + panelH / 2) ?? lot.tiers[0]
            if (support.d * 0.5 >= Math.abs(d * ((j + 0.5) / col - 0.5))) {
              board(
                support.x + s * support.w * 0.5,
                y,
                z + d * ((j + 0.5) / col - 0.5),
                (s * Math.PI) / 2,
                d / col - 1,
                panelH,
              )
            }
            y += panelH + 1.32
            if (r() < 0.25) break
          }
        }
      }
      if (lot.billboard)
        board(
          x,
          6,
          z + lot.front * d * 0.5,
          lot.front > 0 ? 0 : Math.PI,
          Math.min(w - 1.4, 23),
          Math.min(h - 7, 9 + r() * 16),
        )
    }
  }
  // Above the shop signs, a second band of painted lightboxes faces the
  // cross streets. Use the widest uninterrupted floors, clear of the bridges.
  for (const b of blocks) {
    if (b.park || Math.abs(b.i) > 5 || b.j < -17 || b.j > 32) continue
    const face = b.i < 0 ? 1 : -1
    const lot = b.i < 0 ? b.lots.at(-1)! : b.lots[0]
    const launch = (b.i === 0 && b.j === -2) || (b.i === -1 && b.j === -3)
    if (!launch && (lot.h < 137 || lot.seed % 4 !== 0)) continue
    const f = lot.tiers.reduce((a, b) => (b.h > a.h ? b : a))
    if (f.w < 12 || f.h < 40) continue
    const size = Math.min(21, f.w * 0.78)
    const y = launch ? (b.i === 0 ? 123 : 90) : f.y + f.h * 0.59
    const side = b.j <= 0 ? 1 : -1
    board(f.x, y, f.z + side * f.d * 0.5, side === 1 ? 0 : Math.PI, size, size * 1.06)
    if (launch) {
      const width = Math.min(17, f.d * 0.34)
      board(f.x + face * f.w * 0.5, y - 31, f.z + f.d * 0.24, (face * Math.PI) / 2, width, width * 1.17)
    }
  }
  const group = new T.Group()
  const g = new T.PlaneGeometry()
  g.setAttribute('poster', new T.InstancedBufferAttribute(new Float32Array(tiles), 1))
  const m = new T.MeshBasicMaterial({ map: atlas() })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { localTime: light.uniforms.clockTime, evening: light.uniforms.night })
    s.vertexShader =
      'attribute float poster; varying float art;\n' +
      s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n art=poster;')
    s.fragmentShader =
      'uniform float localTime,evening; varying float art;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      float t=localTime*.099+art*.173;
      float slide=smoothstep(.918,.991,fract(t)-vMapUv.y*.009);
      vec2 puv=vMapUv;
      puv.y+=.012*cos(t*6.28)*sin(3.14159*puv.y);
      float id=mod(art+floor(t)+step(1.-slide,puv.x),12.);
      vec2 coord=(vec2(mod(id,4.),2.-floor(id/4.))+.005+fract(puv+vec2(slide,0.))*.99)/vec2(4.,3.);
      diffuseColor.rgb=texture2D(map,coord).rgb*(1.33+evening*1.1);
      diffuseColor.rgb*=.92+.07*cos(puv.y*520.);
    `,
      )
  }
  const panels = new T.InstancedMesh(g, m, positions.length)
  positions.forEach((p, i) => panels.setMatrixAt(i, p))
  group.add(panels)
  frame.finish(group)
  group.name = 'Theater District'
  scene.add(group)
}
function crane(b: Batch, l: Lot, solids: Solid[]) {
  const t = l.tiers.at(-1)!
  const x = t.x - t.w * 0.24,
    z = t.z,
    y = l.h
  const orange = 0xe49627,
    ink = 0x2f3338,
    base = y + 34
  const s = l.seed % 2 === 0 ? 1 : -1
  for (const side of [-1, 1]) {
    for (const face of [-1, 1]) {
      b.put(x + side, base - 17, z + face, 0.21, 34, 0.21, orange)
      solid(solids, x + side, y, z + face, 0.21, 34, 0.21, 'metal')
    }
    for (let i = 0; i < 17; i++) {
      const a = i % 2 === 0 ? 1 : -1,
        h = y + i * 2
      b.rod(x - a, h, z + side, x + a, h + 2, z + side, 0.146, orange)
      b.rod(x + side, h, z - a, x + side, h + 2, z + a, 0.146, orange)
    }
    b.put(x + 14 * s, base, z + side, 62, 0.31, 0.28, orange)
    solid(solids, x + 14 * s, base - 0.155, z + side, 62, 0.31, 0.28, 'metal')
    b.rod(x + side, base, z + side, x, base + 9, z, 0.165, orange)
    b.rod(x, base + 9, z, x + (side === 1 ? 34 : -15) * s, base + 1.7, z, 0.093, ink)
    for (let k = -17; k < 45; k += 2) {
      b.rod(x + k * s, base, z + side, x + (k + 1) * s, base + 1.6, z, 0.132, orange)
      b.rod(x + (k + 1) * s, base + 1.6, z, x + (k + 2) * s, base, z + side, 0.132, orange)
    }
    b.put(x + 28 * s + side * 0.34, base - 9, z, 0.075, 18, 0.075, ink)
  }
  b.put(x + 14 * s, base + 1.6, z, 62, 0.18, 0.18, orange)
  b.put(x, base - 1.9, z, 4.7, 2, 4.7, 0xc56a14)
  b.put(x - 14 * s, base - 1.2, z, 4, 3.7, 2.6, 0x686660)
  b.put(x + 2.1 * s, base - 1.43, z - 1.25, 2.2, 2.55, 2.1, 0x36505d)
  b.put(x + 28 * s, base - 18, z, 1, 0.84, 0.84, orange)
  solid(solids, x, base - 2.9, z, 4.7, 2, 4.7, 'metal')
  solid(solids, x - 14 * s, base - 3.05, z, 4, 3.7, 2.6, 'metal')
}
export function district(scene: T.Scene, light: Lighting, blocks: Block[], solids: Solid[]) {
  signs(scene, light, blocks, solids)
  const groups = new Map<number, Batch>()
  for (const b of blocks) {
    const k = Math.floor(b.j / 8)
    if (!groups.has(k)) groups.set(k, new Batch())
    const batch = groups.get(k)!
    for (const lot of b.lots) {
      if (lot.style === Style.Scaffold && lot.seed % 5 === 0) crane(batch, lot, solids)
    }
  }
  const sites = new T.Group()
  for (const batch of groups.values()) batch.finish(sites)
  scene.add(sites)
}
