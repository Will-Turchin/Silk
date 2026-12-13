import { Batch } from './batch'
import { AX, AZ, random, type Block, type Lot, Style } from './plan'

const metal = 0x4a4b4a,
  iron = 0x353437,
  pipe = 0x9b9890,
  rim = 0xc6bcaa
const signs = [0x97362a, 0x277876, 0x1d2f42, 0xb88a4c, 0x3e4a4e, 0x202123]
function platform(b: Batch) {
  b.put(-13.8, 147.75, -18, 6.4, 0.5, 13, 0x555658)
  for (const z of [-12, -18, -24]) {
    b.rod(-17, 141.6, z, -10.8, 147.48, z, 0.29, 0x36393b)
    b.put(-13.83, 147.35, z, 6.4, 0.31, 0.46, metal)
  }
  for (let i = 0; i < 16; i++) {
    const z = -24.07 + i * 0.805
    b.put(-13.88, 148.008, z, 6.17, 0.022, 0.786, i % 4 === 0 ? 0x4c5155 : 0x474b50)
    for (const x of [-16.8, -13.72, -10.98]) {
      b.put(x, 148.032, z, 0.063, 0.035, 0.063, pipe, 1)
    }
    if (i < 14) b.put(-10.8, 148.03, z + 0.51, 0.157, 0.042, 0.68, 0xcf8324)
  }
  b.put(-13.8, 148.035, -24.36, 6.37, 0.07, 0.24, 0xc28230)
  for (let n = 0; n < 26; n++) b.put(-16.84 + n * 0.24, 148.073, -24.36, 0.109, 0.01, 0.26, 0x2d2e31, 0, -0.41)
  for (let n = 0; n < 5; n++) {
    const z = -12.1 - n * 2.25
    b.put(-10.72, 148.56, z, 0.087, 1.17, 0.087, metal, 1)
    b.put(-10.72, 149.06, z, 0.099, 0.15, 0.099, 0xc88828, 1)
  }
  for (const h of [148.51, 149.176]) b.put(-10.72, h, -16.6, 0.076, 9.16, 0.076, metal, 1, Math.PI / 2)
}
function roof(b: Batch, l: Lot, r: () => number, close: boolean) {
  const top = l.tiers.at(-1)!
  if (top.w < 6) return
  const { x, z, w, d } = top,
    y = l.h
  if (l.tower) {
    const tx = x - w * 0.23,
      tz = z + d * 0.23
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) b.put(tx + s * 1.88, y + 1.6, tz + t * 1.88, 0.19, 3.2, 0.19, metal)
      b.rod(tx - 1.86, y + 0.1, tz + 1.87 * s, tx + 1.86, y + 3, tz + 1.87 * s, 0.11, metal)
      b.rod(tx + 1.86 * s, y + 0.1, tz - 1.87, tx + 1.86 * s, y + 3, tz + 1.87, 0.11, metal)
    }
    b.put(tx, y + 3, tz, 5.7, 0.32, 5.7, metal)
    b.put(tx, y + 5.85, tz, 5.77, 5.62, 5.77, 0x825942, 1)
    b.put(tx, y + 9.43, tz, 6.32, 1.7, 6.32, 0x4c4944, 2)
    for (let i = 0; i < 7; i++) b.put(tx, y + 3.34 + i * 0.838, tz, 5.89, 0.075, 5.89, iron, 1)
    if (close) {
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12
        b.put(tx + Math.sin(a) * 2.89, y + 5.85, tz + Math.cos(a) * 2.89, 0.038, 5.56, 0.038, 0x4a3e35)
      }
      for (const s of [-1, 1]) b.put(tx + 3, y + 5, tz + s * 0.32, 0.06, 9.8, 0.06, iron)
      for (let i = 0; i < 25; i++) b.put(tx + 3, y + i * 0.37 + 0.35, tz, 0.074, 0.041, 0.68, iron)
    }
  }
  const u = l.plant[0]
  if (!u) return
  const mast = 3 + r() * 11
  b.put(u.x, u.y + u.h + 0.18, u.z, u.w + 0.25, 0.36, u.d + 0.25, metal)
  if (r() < 0.46 || l.landmark) {
    b.put(u.x + 1, y + u.h + mast / 2, u.z, 0.13, mast, 0.13, metal)
    for (let i = 0; i < 4; i++)
      b.put(u.x + 1, y + u.h + mast - 0.6 - i * 0.48, u.z, 1.1 + i * 0.58, 0.068, 0.086, iron)
    b.rod(u.x + 1, u.y + u.h + mast * 0.54, u.z, x + w * 0.36, y, z - d * 0.28, 0.045, metal)
  }
  for (const p of l.plant.slice(1)) {
    const top = y + p.h
    b.put(p.x, top, p.z, p.w + 0.12, 0.19, p.d + 0.12, p.color)
    for (const sign of [-1, 1]) {
      const size = Math.min(p.w * 0.69, p.d * 0.39)
      const zc = p.z + sign * p.d * 0.235
      b.put(p.x, top + 0.14, zc, size, 0.18, size, metal, 1)
      b.put(p.x, top + 0.24, zc, size * 0.83, 0.045, size * 0.83, 0x242729, 1)
      if (close) {
        b.put(p.x, top + 0.3, zc, size * 0.22, 0.16, size * 0.22, pipe, 1)
        for (let i = 0; i < 6; i++)
          b.put(p.x, top + 0.27, zc, 0.04, 0.025, size * 0.81, metal, 0, 0, (i * Math.PI) / 6)
        for (let i = 0; i < 5; i++)
          b.put(p.x + sign * p.w * 0.5, top - 0.32 - i * 0.15, p.z, 0.096, 0.08, p.d * 0.91, 0x575858)
      }
    }
  }
  if (!close) return
  // Duct, risers and walkways connect the water and climate plant.
  for (const s of [-1, 1]) {
    b.put(x + s * 0.15, y + 0.29, z, 0.21, 0.21, d * 0.72, pipe, 1, Math.PI / 2)
    b.put(x + s * 0.15, y + 0.83, z - d * 0.36, 0.21, 1.28, 0.21, pipe, 1)
  }
  for (let v = -d * 0.3; v < d * 0.35; v += 2.6) b.put(x, y + 0.12, z + v, 0.9, 0.24, 0.32, metal)
  b.put(u.x, y + 1.34, u.z + u.d / 2, 1.74, 2.68, 0.13, iron)
  b.put(u.x, y + 1.3, u.z + u.d / 2 + 0.1, 1.48, 2.52, 0.12, 0x737a7b)
  b.put(u.x + 0.58, y + 1.27, u.z + u.d / 2 + 0.2, 0.22, 0.06, 0.07, rim)
  b.put(u.x - 1.1, y + 1.08, u.z + u.d / 2 + 0.2, 0.3, 0.56, 0.27, metal)
  for (const s of [-1, 1]) {
    b.put(x + w * 0.38, y + 0.73, z + s * d * 0.26, 0.41, 1.46, 0.41, pipe, 1)
    b.put(x + w * 0.38, y + 1.55, z + s * d * 0.26, 0.73, 0.34, 0.73, metal, 1)
  }
  if (l.style === Style.Condo || l.style === Style.Stone) {
    for (let i = -1; i <= 1; i++) {
      const pz = z + i * d * 0.24
      b.put(x + w * 0.34, y + 0.33, pz, 2, 0.65, 2.3, 0x8f7263)
      b.tree(x + w * 0.34, y + 0.66, pz, 3.2, r)
      b.put(x + w * 0.24, y + 0.4, pz, 1.06, 0.41, 2.1, rim)
    }
  } else if (r() < 0.26) {
    for (let i = 0; i < 4; i++) {
      b.put(x - w * 0.28, y + 0.46, z + i * 2.35, 3.5, 0.11, 2.24, 0x242f43, 0, -0.27)
      b.put(x - w * 0.28, y + 0.3, z + i * 2.35, 0.34, 0.6, 1, iron)
    }
  }
}
function elevation(b: Batch, l: Lot, detailed: boolean) {
  for (const t of l.tiers) {
    const { x, z, w, d, y, h, style } = t
    if (w < 4) continue
    const vintage = style === 0 || style === 1 || style === 2 || style === 7
    const trim = vintage ? 0xc5ac91 : style === Style.Steel ? 0x484848 : 0xa8a9a8
    b.put(x, y + h - 0.14, z, w + 0.38, 0.27, d + 0.38, trim)
    b.put(x, y + h - 0.44, z, w + 0.21, 0.25, d + 0.21, metal)
    for (const s of [-1, 1]) {
      const cap = l.landmark === 'Launch' ? 0.12 : 0.39
      b.put(x, y + h + cap * 0.5, z + s * (d * 0.5 - 0.13), w, cap, 0.3, trim)
      b.put(x + s * (w * 0.5 - 0.14), y + h + cap * 0.5, z, 0.32, cap, d, trim)
    }
    if (style === Style.Deco || style === Style.Crown || style === Style.Steel || style === Style.Stone) {
      const count = Math.max(3, Math.round(w / (style === Style.Deco ? 2.67 : 5)))
      const count2 = Math.max(3, Math.round(d / (style === Style.Deco ? 2.67 : 5)))
      for (let i = 1; i < count; i++)
        b.put(
          x - w * 0.5 + (w * i) / count,
          y + h * 0.5,
          z,
          0.39,
          h - 0.25,
          d + 0.64,
          style === Style.Steel ? iron : t.color,
        )
      for (let i = 1; i < count2; i++)
        b.put(
          x,
          y + h * 0.5,
          z - d * 0.5 + (d * i) / count2,
          w + 0.59,
          h - 0.25,
          0.39,
          style === Style.Steel ? iron : t.color,
        )
    }
    const count = Math.max(1, Math.round(h / t.floor))
    const step = h / count
    if (style === Style.Condo || style === Style.Scaffold || style === Style.Band || style === Style.Glass) {
      const size = style === 6 ? 1.44 : 0.22
      for (let i = 1; i < count; i += style === 3 ? 5 : 1) {
        if (i * step + y < 4.9) continue
        b.put(x, y + step * i, z, w + size, 0.18, d + size, style === Style.Glass ? metal : trim)
        if (style === 6 && detailed)
          for (const s of [-1, 1]) {
            b.put(x, y + step * i + 0.96, z + s * (d / 2 + 0.59), w, 0.095, 0.085, metal)
            for (let j = -w * 0.49; j < w * 0.5; j += 3.3)
              b.put(x + j, y + step * i + 0.5, z + s * (d / 2 + 0.59), 0.057, 1, 0.07, metal)
          }
      }
    }
    if (vintage && h > 20) {
      b.put(x, y + h - step, z, w + 0.48, 0.44, d + 0.48, trim)
      b.put(x, y + h - step + 0.43, z, w + 0.28, 0.13, d + 0.28, trim)
    }
    if (!detailed || !(style === 0 || style === 7 || style === 1)) continue
    const s = l.front,
      pz = z + s * (d / 2 + 0.78),
      px = x + w * 0.136
    for (let i = 2; i < count; i++) {
      const py = y + i * step + 0.4
      b.put(px, py, pz, 4.1, 0.11, 1.56, iron)
      b.put(px, py + 1, pz + s * 0.77, 4.1, 0.062, 0.072, metal)
      for (let j = -2; j < 2.1; j += 0.49) b.put(px + j, py + 0.54, pz + s * 0.77, 0.041, 1.05, 0.045, iron)
      for (const n of [-1, 1]) {
        b.put(px + n * 2, py + 1, pz, 0.068, 0.068, 1.59, iron)
        b.rod(px - 1.7, py - step, pz + n * 0.38, px + 1.7, py, pz + n * 0.38, 0.095, iron)
      }
      for (let j = 0; j < 10; j++)
        b.put(px - 1.7 + j * 0.34, py - step + step * j * 0.1, pz, 0.21, 0.067, 0.94, metal)
      if (i % 2 === 1) b.put(x - w * 0.24, py + 0.15, pz - s * 0.5, 1, 0.51, 0.68, 0x9c9992)
    }
  }
}
function serviceDoor(b: Batch, l: Lot, s: number) {
  const r = random(l.seed ^ 384)
  const z = l.z + (s * l.d) / 2
  const x = l.x + (r() - 0.5) * l.w * 0.45
  const paint = [0x795f54, 0x707677, 0x4c6468, 0x61686a][Math.floor(r() * 4)]
  const w = r() > 0.44 ? 3.84 : 1.5
  // Recessed steel shutter and channel, rubber skirt, amber bollards.
  b.put(x, 1.73, z + s * 0.11, w + 0.32, 3.46, 0.38, iron)
  b.put(x, 1.69, z + s * 0.27, w, 3.24, 0.11, paint)
  if (w > 2) {
    for (let i = 1; i < 25; i++) b.put(x, 0.16 + i * 0.126, z + s * 0.33, w, 0.021, 0.033, metal)
    for (const dx of [-2.08, 2.08]) {
      b.put(x + dx, 0.54, z + s * 0.59, 0.157, 1.08, 0.157, 0xca872e, 1)
      b.put(x + dx, 0.94, z + s * 0.59, 0.16, 0.098, 0.16, iron, 1)
    }
  } else {
    b.put(x, 2.26, z + s * 0.34, 1.05, 0.72, 0.06, 0x233137)
    b.put(x, 1.31, z + s * 0.384, 1.18, 0.09, 0.087, pipe)
  }
  b.put(x, 3.89, z + s * 0.29, 1.84, 0.19, 0.62, iron)
  b.put(x, 3.77, z + s * 0.32, 1.46, 0.085, 0.43, 0xffe6b9)
  const dx = x + (x > l.x ? -1 : 1) * (w * 0.5 + 1.75)
  for (let i = 0; i < 2; i++) {
    b.put(dx + 0.24 * i, 2.46, z + s * 0.19, 0.116, 4.9, 0.116, pipe, 1)
    for (let j = 0; j < 3; j++) b.put(dx + 0.24 * i, 0.64 + 1.62 * j, z + s * 0.19, 0.179, 0.087, 0.179, metal, 1)
  }
  b.put(dx + 0.1, 1.53, z + s * 0.22, 1.33, 1.04, 0.5, metal)
  for (let i = 0; i < 6; i++) b.put(dx + 0.39, 1.21 + 0.062 * i, z + s * 0.477, 0.44, 0.035, 0.047, iron)
  b.put(dx - 0.23, 1.69, z + s * 0.479, 0.41, 0.24, 0.034, 0xc28a41)
  // Waste carts with moulded ribs and wheels against the wall.
  const u = l.x + (x > l.x ? 1 : -1) * (l.w * 0.5 - 2.38)
  if (Math.abs(u - x) > w * 0.5 + 1.4) {
    for (const i of [-1, 1]) {
      const a = u + i * 0.47
      for (const d of [-0.32, 0.32]) b.put(a + d, 0.14, z + s * 0.72, 0.21, 0.135, 0.21, iron, 1, Math.PI / 2)
      b.put(a, 0.69, z + s * 0.72, 0.8, 0.96, 0.95, i < 0 ? 0x23584f : 0x33434a)
      b.put(a, 1.18, z + s * 0.72, 0.88, 0.12, 1.04, iron)
      b.put(a, 0.87, z + s * 1.2, 0.28, 0.17, 0.025, 0xc5bfa3)
      for (const d of [-0.31, 0.31]) b.put(a + d, 0.7, z + s * 1.19, 0.045, 0.91, 0.055, metal)
    }
  }
}
function streetfront(b: Batch, l: Lot, r: () => number) {
  const { x, w, z, d } = l
  const shade = signs[Math.floor(r() * signs.length)]
  b.put(x, 4.97, z, w + 0.68, 0.34, d + 0.68, metal)
  b.put(x, 0.32, z, w + 0.22, 0.46, d + 0.22, 0x706c65)
  for (const s of [-1, 1]) {
    const fx = x + s * w * 0.5
    b.put(fx, 3.83, z, 0.63, 1.23, d - 0.18, shade)
    for (let u = -d * 0.45; u < d * 0.48; u += 5.8) {
      b.put(fx, 2.4, z + u, 0.57, 4.8, 0.31, l.color)
      b.put(fx + s * 0.47, 3.3, z + u + 2.5, 1.23, 0.21, 4.74, shade, 0, 0, -s * 0.15)
      b.put(fx + s * 1.12, 3.08, z + u + 2.5, 0.14, 0.29, 4.74, shade)
    }
    if (d === 28 && s !== l.front) {
      serviceDoor(b, l, s)
      continue
    }
    const fz = z + s * (d / 2 + 0.15)
    for (let u = 0; u <= Math.floor(w / 5.4); u++) {
      b.put(x - w / 2 + (u * w) / Math.floor(w / 5.4), 2.56, fz, 0.37, 4.93, 0.65, l.color)
    }
    b.put(x, 3.88, fz, w, 0.91, 0.49, shade)
    b.put(x, 3.19, fz + s * 0.83, Math.min(w * 0.86, 15), 0.14, 2.08, shade, 0, -s * 0.19)
    b.put(x, 2.85, fz + s * 1.79, Math.min(w * 0.86, 15), 0.36, 0.11, shade)
    b.put(x, 1.55, fz, 0.14, 3, 0.51, iron)
    for (const side of [-1, 1]) b.put(x + side * 1.51, 1.57, fz, 0.14, 3.1, 0.51, iron)
  }
}
export function details(b: Batch, block: Block, close: boolean) {
  const r = random(block.seed)
  if (block.park) {
    b.put((block.i + 0.5) * AX, 0.084, (block.j + 0.5) * AZ, 138, 0.16, 62, 0x67733d)
    for (let u = 0; u < 38; u++) {
      const x = r() * 134 - 67,
        z = r() * 56 - 28
      if (Math.abs(z) > 3 && Math.abs(x) > 4)
        b.tree((block.i + 0.5) * AX + x, 0.16, (block.j + 0.5) * AZ + z, 5 + r() * 8, r)
    }
    b.put((block.i + 0.5) * AX, 0.17, (block.j + 0.5) * AZ, 138, 0.08, 4.3, 0xb19f82)
    b.put((block.i + 0.5) * AX, 0.17, (block.j + 0.5) * AZ, 5.2, 0.08, 62, 0xb19f82)
    return
  }
  for (const lot of block.lots) {
    const seed = random(lot.seed)
    if (lot.landmark === 'Launch') platform(b)
    elevation(b, lot, close)
    roof(b, lot, seed, close)
    if (close) streetfront(b, lot, r)
  }
}
