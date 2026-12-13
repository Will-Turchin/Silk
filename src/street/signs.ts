import * as T from 'three'
import { A, B, Block, Batch, surface } from './model'

const businesses = [
  'DELI & GROCERY',
  'NINTH STREET ROASTERS',
  'Hudson Books',
  'PIZZA   •   PASTA',
  '✚   APOTHECARY',
  'OCTAVE     RECORDS',
  'BRASS  &  BIRCH',
  'FRESH   MARKET',
  'HARTWELL',
  'R I V E R     H O T E L',
  'Alba   Ristorante',
  'EASTSIDE  PHARMACY',
  'YORK  DRY  CLEANERS',
  'BANK OF MILLSTONE',
  'C L A R E M O N T',
  'SUSHI    HOUSE',
  'T H R E A D    &    C O .',
  'METRO   NEWS',
  'ORCHARD   OPTICS',
  'Arbor  Café',
  'J A D E    C O U R T',
  'BOOKS   &   GIFTS',
  'WEST    WINE    CO.',
  'LOTUS    GARDEN',
  'Fine Arts Society',
  'AVENUE    DENTAL',
  'LUMEN     STUDIO',
  'Gallery   No. 7',
  'U N I O N    W O R K S',
  'WEST   END   GRILL',
  'H O L L A N D',
  'Gotham   Coffee',
  'PAPER    SUPPLY',
  'LANE & ROSE',
  'ARCHER    ATHLETICS',
  'Twenty   Eight',
  'ONE   HOUR   PHOTO',
  'Corner  Bakery',
  'GREENWICH  GYM',
  'NORTH   STAR   BANK',
]
const crossStreets = [
  'Bleecker St',
  'Houston St',
  'Prince St',
  'Spring St',
  'Broome St',
  'Grand St',
  'Canal St',
  'Walker St',
  'White St',
  'Franklin St',
  'Leonard St',
  'Worth St',
  'Duane St',
  'Chambers St',
  'Barclay St',
  'Fulton St',
]
const avenues = [
  'Riverside Dr',
  'West End Av',
  '12 Av',
  '11 Av',
  '10 Av',
  '9 Av',
  '8 Av',
  '7 Av',
  '6 Av',
  '5 Av',
  'Madison Av',
  'Park Av',
  'Lexington Av',
  '3 Av',
  '2 Av',
  '1 Av',
  'York Av',
]
const alphabet = ['bold 57px Arial', 'bold 60px Georgia', 'bold 58px Arial', 'bold 54px Georgia', 'bold 59px Calibri']
const tilesX = 4,
  tilesY = 40
const row = 64,
  col = 512
function atlas() {
  const { ctx, texture } = surface(col * tilesX, row * tilesY)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let n = 0; n < tilesX * tilesY; n++) {
    const x = (n % tilesX) * col,
      y = Math.floor(n / tilesX) * row
    const number = 124 - n
    const store = n < businesses.length
    const name = store
      ? businesses[n]
      : n >= 140
        ? (avenues[n - 140] ?? 'East River Dr')
        : number >= 1
          ? number + ' St'
          : (crossStreets[-number] ?? 'South St')
    if (!store) {
      ctx.fillStyle = '#e8eddb'
      ctx.fillRect(x + 2, y + 1, 508, 62)
      ctx.fillStyle = '#005736'
      ctx.fillRect(x + 6, y + 3, 500, 58)
    }
    ctx.font = store ? alphabet[n % 5] : 'bold 46px Arial'
    const scale = store ? 1 : Math.min(2.18, 437 / ctx.measureText(name).width)
    ctx.save()
    ctx.translate(x + 256, y + 34)
    ctx.scale(scale, 1)
    if (store) {
      ctx.fillStyle = '#15110d'
      ctx.fillText(name, 2, 2, 492)
    }
    ctx.fillStyle = n === 4 ? '#71f3a1' : store && n % 4 === 1 ? '#ffd799' : '#fff6e8'
    ctx.fillText(name, 0, 0, 492)
    ctx.restore()
  }
  return texture
}

export class Lettering {
  private signs: Batch
  private uv: T.InstancedBufferAttribute
  private intensity = { value: 0 }
  private active = new Set<Block>()
  private dirty = true
  constructor(scene: T.Scene) {
    const mat = new T.MeshBasicMaterial({ map: atlas(), alphaTest: 0.43 })
    this.uv = new T.InstancedBufferAttribute(new Float32Array(2048 * 2), 2).setUsage(T.DynamicDrawUsage)
    const geometry = new T.PlaneGeometry(1, 1)
    geometry.setAttribute('tile', this.uv)
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.gain = this.intensity
      shader.vertexShader =
        'attribute vec2 tile;\n' +
        shader.vertexShader.replace(
          '#include <uv_vertex>',
          `
        #include <uv_vertex>
        vMapUv=(vMapUv*.96875+.015625+tile)/vec2(4.,40.);
      `,
        )
      shader.fragmentShader =
        'uniform float gain;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        outgoingLight*=vMapUv.y>.75?.55+gain*1.82:.7;
        #include <opaque_fragment>
      `,
        )
    }
    this.signs = new Batch(scene, 'street names and shopfronts', geometry, 2048, mat, false, false)
  }
  private panel(x: number, y: number, z: number, angle: number, w: number, h: number, id: number) {
    if (this.signs.mesh.count >= 2048) return
    this.uv.setXY(this.signs.mesh.count, id % 4, 39 - Math.floor(id / 4))
    this.signs.at(x, y, z, angle, w, h, 1)
  }
  invalidate() {
    this.dirty = true
  }
  update(blocks: Block[], visible: (b: Block) => boolean, night: number) {
    this.intensity.value = night
    for (const b of blocks) {
      if (visible(b) === this.active.has(b)) continue
      this.dirty = true
      break
    }
    if (!this.dirty) return
    this.dirty = false
    this.signs.begin()
    this.active.clear()
    for (const b of blocks) {
      const { i, j } = b
      const x = i * A,
        z = j * B
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2,
          c = Math.cos(a),
          s = Math.sin(a)
        const id = k % 2 === 0 ? Math.min(139, Math.max(40, 82 + j)) : 140 + Math.max(0, Math.min(16, i + 8))
        for (const face of [-1, 1]) {
          this.panel(
            x + 11.769 * c - (12.61 - face * 0.03) * s,
            3.855,
            z - (7.57 - face * 0.03) * c - 6.729 * s,
            a + (face < 0 ? Math.PI : 0),
            1.68,
            0.389,
            id,
          )
        }
      }
      if (!visible(b)) continue
      this.active.add(b)
      for (const lot of b.lots ?? []) {
        const { x: cx, z: cz, w, d, seed } = lot
        const id = seed % businesses.length
        const width = Math.min(w * 0.74, Math.max(4.4, businesses[id].length * 0.47))
        for (const s of [-1, 1]) {
          if ((s === 1 && cz + d * 0.5 > z + 71) || (s === -1 && cz - d * 0.5 < z + 13)) {
            this.panel(cx, 3.937, cz + s * (d * 0.5 + 0.491), s === 1 ? 0 : Math.PI, width, 0.646, id)
          }
          if ((s === 1 && cx + w * 0.5 > x + 152) || (s === -1 && cx - w * 0.5 < x + 20)) {
            const bays = d > 40 ? 3 : 1
            for (let k = 0; k < bays; k++) {
              const shop = (id + k * 11) % businesses.length
              this.panel(
                cx + s * (w * 0.5 + 0.344),
                3.98,
                cz + d * ((k + 0.5) / bays - 0.5),
                (s * Math.PI) / 2,
                Math.min(11.4, Math.max(5.2, businesses[shop].length * 0.51)),
                0.788,
                shop,
              )
            }
          }
        }
      }
    }
    this.uv.needsUpdate = true
    this.signs.end()
  }
}
