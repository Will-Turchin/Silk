import * as T from 'three'
import { Batch } from './batch'
import { overlook, type plan } from './plan'
import type { Solid } from '../physics'

const ink = 0x14152a,
  steel = 0x69779b,
  white = 0xcad5ee,
  cyan = 0x40eaff,
  berry = 0xff215a
const lights = new T.MeshBasicMaterial({ color: new T.Color(2.9, 2.9, 2.9) })

function express() {
  const train = new T.Group(),
    b = new Batch(),
    lit = new Batch()
  for (let i = -2; i <= 2; i++) {
    const x = i * 13
    b.put(x, 1.75, 0, 12.7, 2.85, 3.26, white)
    b.put(x, 2.03, 0, 12.74, 1.43, 3.32, ink)
    b.put(x, 0.4, 0, 12.68, 0.55, 3, ink)
    b.put(x, 3.25, 0, 11.94, 0.18, 2.8, steel)
    b.put(x, 3.43, 0, 7, 0.24, 2.37, ink)
    if (i < 2) b.put(x + 6.5, 1.68, 0, 0.38, 2.5, 2.76, ink)
    for (const s of [-1, 1]) {
      lit.put(x, 0.84, s * 1.64, 12.68, 0.22, 0.06, berry)
      for (let j = -4; j <= 4; j++) {
        if (Math.abs(j) === 3) b.put(x + j * 1.31, 1.66, 1.664 * s, 1.3, 2.6, 0.07, steel)
        lit.put(x + j * 1.31, 2.07, 1.71 * s, 1.06, 1, 0.04, Math.abs(j) === 3 ? 0x66a5cf : 0xffdfa8)
        b.put(x + j * 1.31, 2.07, 1.74 * s, 0.065, 1.1, 0.06, ink)
      }
      if (i === s * 2) {
        b.put(x + s * 6.12, 1.31, 0, 1.2, 2.28, 3.15, berry, 0, 0, 0, 0.34 * s)
        lit.put(x + s * 6.81, 1, 0, 0.06, 0.23, 2.52, s === 1 ? white : berry)
      }
    }
  }
  b.finish(train)
  lit.finish(train, false, lights)
  return train
}
export class Transit {
  private cars: { model: T.Group; start: number; end: number; speed: number; phase: number; box: Solid }[] = []
  contacts: Solid[] = []
  constructor(scene: T.Scene, map: ReturnType<typeof plan>) {
    const girders = new Batch(),
      trim = new Batch()
    for (const { x, y, z, w, d, open } of map.bridges) {
      const tint = open ? cyan : z < 0 ? 0x6cbeff : 0xff4487
      const base = y - (open ? 1.6 : 5.6)
      if (open) {
        const lip = z - d / 2,
          top = y + overlook.mast
        girders.put(0, (top + y) / 2, lip + 0.7, 0.66, overlook.mast, 0.74, steel)
        girders.put(0, top - 0.19, lip + 0.7, 2.4, 0.38, 1.4, ink)
        girders.put(0, top - 0.03, lip + 0.7, 2.41, 0.06, 1.41, 0x475379)
        trim.put(0, top - 0.08, lip, 2.4, 0.029, 0.017, berry)
        for (let i = -6; i <= 6; i++) {
          girders.put(i * 0.18, top - 0.26, lip, 0.058, 0.17, 0.024, steel, 0, 0, -0.48)
          girders.put(i * 0.18, top + 0.001, lip + 0.11, 0.064, 0.002, 0.195, ink, 0, -0.44)
        }
        for (const side of [-1, 1]) {
          const xEnd = x + (side * w) / 2
          girders.rod(0, top - 1, lip + 0.69, xEnd, y, lip + 0.69, 0.166, steel)
          trim.rod(0, top - 1, lip + 0.64, xEnd, y, lip + 0.64, 0.092, cyan)
          girders.rod(0, top - 0.39, lip + 0.7, side * 4, y, lip + 0.7, 0.38, ink)
          girders.rod(0, top - 1.53, lip + 0.7, side * 0.93, top - 0.36, lip + 0.7, 0.175, steel)
          for (let j = 1; j < 8; j++) {
            const h = (overlook.mast - 1) * (1 - j / 8)
            girders.put((xEnd * j) / 8, y + h / 2, lip + 0.7, 0.085, h, 0.085, white)
          }
        }
      }
      girders.put(x, base + 0.55, z, w, 1.1, d, ink)
      girders.put(x, y - 0.27, z, w, 0.54, d, steel)
      if (!open) girders.put(x, y - 2.75, z, w, 4.51, d - 0.15, 0x203860)
      const n = Math.ceil(w / 3.25),
        pitch = w / n
      for (const s of [-1, 1]) {
        const face = z + (s * d) / 2
        trim.put(x, base + 0.48, face, w, 0.16, 0.1, tint)
        trim.put(x, y - 0.17, face, w, 0.074, 0.07, open ? berry : tint)
        for (let k = 0; k < n; k++) {
          const a = x - w / 2 + k * pitch
          if (open) {
            if (s === 1) girders.put(a + pitch / 2, y + 0.012, z, pitch - 0.045, 0.024, d - 0.1, 0x283152)
            for (let i = 0; i < 12; i++) {
              girders.put(a + (i * pitch) / 12, y + 0.03, face - 0.28 * s, 0.1, 0.02, 0.39, ink, 0, 0.53)
            }
            trim.put(a + pitch / 2, y + 0.032, face - 0.56 * s, pitch - 0.2, 0.016, 0.047, cyan)
          } else {
            trim.put(a + pitch / 2, y - 2.46, face, pitch - 0.16, 2.75, 0.036, (k + z) % 3 ? 0x387d9d : 0x635989)
            girders.put(a + pitch / 2, y - 2.46, face + 0.035 * s, 0.1, 3, 0.08, ink)
            girders.rod(
              a,
              y - (k % 2 ? 0.45 : 4.55),
              face + 0.08 * s,
              a + pitch,
              y - (k % 2 ? 4.55 : 0.45),
              face + 0.08 * s,
              0.22,
              steel,
            )
          }
          girders.put(a, base + 0.55, face, 0.24, 1.03, 0.16, steel)
        }
      }
    }
    // Tall towers carry red obstruction lights and antennas above the parapets.
    for (const { lot, h, x, z } of map.beacons) {
      const roof = lot.tiers.at(-1)!
      girders.put(x, lot.h + h / 2, z, 0.29, h, 0.29, steel)
      for (let j = 0; j < 4; j++) {
        const y = lot.h + h - 1 - j * 1.15
        girders.put(x, y, z, 1.4 + j * 0.48, 0.12, 0.16, steel)
      }
      trim.put(x, lot.h + h, z, 0.81, 1.45, 0.81, berry)
      trim.put(roof.x, lot.h + 0.15, roof.z + roof.d * 0.5, roof.w, 0.4, 0.41, lot.seed % 2 ? cyan : berry)
    }
    const spans = new T.Group()
    girders.finish(spans)
    trim.finish(spans, false, lights)
    scene.add(spans)
    const train = express()
    map.rails.forEach(({ start, end, z, y, piers }, i) => {
      const b = new Batch(),
        lit = new Batch(),
        rail = new T.Group()
      const x = (start + end) / 2,
        w = end - start
      b.put(x, y - 1.24, z, w, 2.1, 2.7, ink)
      b.put(x, y - 0.17, z, w, 0.34, 3.6, white)
      b.put(x, y - 2.17, z, w, 0.28, 3.25, steel)
      for (const side of [-1, 1]) {
        lit.put(x, y - 0.66, z + side * 1.36, w, 0.24, 0.12, i % 2 ? berry : cyan)
      }
      for (const px of piers) {
        b.put(px, y - 2.7, z, 1.7, 1, 18, steel)
        for (const side of [-1, 1]) {
          b.put(px, (y - 3) / 2, z + side * 8.4, 1.45, y - 3, 1.36, steel)
          b.rod(px, y - 8, z + side * 8.4, px, y - 3, z + side * 2, 0.73, steel)
          lit.put(px, y - 3.24, z + side * 4, 0.61, 0.09, 5, 0xffc176)
          lit.put(px, y - 5, z + side * 8.4, 1.5, 0.18, 1.45, berry)
        }
      }
      b.finish(rail)
      lit.finish(rail, false, lights)
      scene.add(rail)
      // Shuttle within the end stops. Moving cars block bodies, the rail is a fixed anchor.
      for (let k = 0; k < 3; k++) {
        const model = train.clone()
        model.position.set(x, y, z)
        scene.add(model)
        const box = { min: new T.Vector3(), max: new T.Vector3(), material: 'metal' }
        this.cars.push({ model, start: start + 36, end: end - 36, speed: 23 + (i % 4), phase: (k - 1) * 0.29, box })
      }
    })
  }
  update(eye: T.Vector3, t: number) {
    this.contacts.length = 0
    for (const { model, start, end, speed, phase, box } of this.cars) {
      const w = end - start
      const progress = ((t * speed) / (0.42 * w) + 0.24) % 2
      // Keep cars evenly spaced in each convoy.
      const shift = phase * w
      const center = 1 - Math.abs(1 - progress)
      const p = model.position
      p.x = start + w * (0.29 + 0.42 * center) + shift
      model.rotation.y = progress > 1 ? Math.PI : 0
      model.visible = p.distanceToSquared(eye) < 1300 ** 2
      if (p.distanceToSquared(eye) < 115 ** 2) {
        box.min.set(p.x - 32.7, p.y, p.z - 1.68)
        box.max.set(p.x + 32.7, p.y + 3.43, p.z + 1.68)
        this.contacts.push(box)
      }
    }
  }
}
