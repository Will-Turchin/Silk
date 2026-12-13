import { Vector3 } from 'three'
import type { Solid } from '../physics'

export const AX = 172,
  AZ = 84
export function random(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0
    let h = Math.imul(n ^ (n >>> 15), 1 | n)
    h = (h + Math.imul(h ^ (h >>> 7), 61 | h)) ^ h
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296
  }
}
export const enum Style {
  Brick,
  Stone,
  Deco,
  Glass,
  Band,
  Steel,
  Condo,
  Loft,
  Crown,
  Scaffold,
}
const palette = [
  [0x955d49, 0x874839, 0x6d4941, 0x9e6748, 0x69413a, 0xac8061],
  [0xd6bb9b, 0xb4a696, 0xdecdb4, 0xc1b3a3, 0x988679],
  [0xe0c8a9, 0xd4c2ab, 0xd0b9a0, 0xbcb4aa, 0xbca58a],
  [0x6a8593, 0x657783, 0x698481, 0x618399, 0x5a6b75],
  [0xb7b8ba, 0xe6daca, 0xb4b2af, 0x808687, 0x5d6266],
  [0x494c4f, 0x685c55, 0x55575b, 0x35444d, 0xa5a399],
  [0xe0ddd1, 0xbdb5a4, 0xebdec8, 0xababa7],
  [0x897367, 0x936451, 0x9e8d81, 0x685e56],
  [0xcabca6, 0xae9e85],
  [0x8e8074],
]
export interface Mass {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  style: Style
  color: number
  seed: number
  floor: number
}
export interface Lot {
  x: number
  z: number
  w: number
  d: number
  h: number
  style: Style
  seed: number
  color: number
  tiers: Mass[]
  plant: Mass[]
  tower: boolean
  landmark: string
  billboard: boolean
  front: number
}
export interface Block {
  i: number
  j: number
  park: boolean
  lots: Lot[]
  seed: number
}
// The overlook spans the two highest towers in the theater district.
export const overlook = { z: 210, deck: 316, depth: 9, mast: 12 }
export const spawn = new Vector3(-11.65, 149.7, -23.7)
export function solid(
  list: Solid[],
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  material: string,
) {
  list.push({ min: new Vector3(x - w / 2, y, z - d / 2), max: new Vector3(x + w / 2, y + h, z + d / 2), material })
}
// Avenue numbers are relative to the launch canyon. North is -Z.
export function plan() {
  const blocks: Block[] = [],
    solids: Solid[] = []
  const marks: Record<string, [string, Style, number]> = {
    '1,5': ['Prism', Style.Glass, 373],
    '-1,6': ['Torch', Style.Deco, 397],
    '0,9': ['Portico', Style.Steel, 345],
    '-2,5': ['Spire', Style.Glass, 314],
    '-3,8': ['Wave', Style.Band, 342],
    '2,8': ['Silver', Style.Deco, 416],
    '1,-8': ['Empire', Style.Deco, 335],
    '-2,-10': ['Chrysler', Style.Deco, 254],
    '-2,42': ['Harbor', Style.Glass, 392],
    '-1,-1': ['Launch', Style.Band, 148],
    '0,-4': ['Exchange', Style.Steel, 173],
    '-1,-5': ['Linen', Style.Deco, 216],
    '2,-17': ['Needle', Style.Condo, 351],
    '1,-18': ['Pearl', Style.Glass, 321],
    '-1,-13': ['Civic', Style.Stone, 212],
  }
  for (let j = -40; j < 52; j++) {
    const half = j < 16 ? 8 : j < 34 ? 7 : j < 45 ? 5 : Math.max(1, Math.ceil((52 - j) * 0.67))
    const offset = j < 16 ? 0 : Math.round(-Math.min(2, (j - 16) / 10))
    for (let i = -half + offset; i < half + offset; i++) {
      const seed = ((i + 17) * 37121 + (j + 42) * 113791) ^ 188
      const r = random(seed),
        mark = marks[i + ',' + j]
      const park = (j < -18 && i >= -2 && i <= 1) || (j === 3 && i === 1) || (!mark && r() < 0.021)
      const block: Block = { i, j, park, lots: [], seed }
      blocks.push(block)
      if (park) continue
      const core = Math.exp(-Math.pow((j + 5) / 14, 2) - Math.pow(i / 4.9, 2))
      const south = Math.exp(-Math.pow((j - 43) / 6, 2) - Math.pow((i + 2) / 4, 2))
      const density = Math.max(core, south)
      const n = mark ? 3 : Math.floor(4.5 + r() * 3 - density * 2)
      const lots = Array.from({ length: n }, (_, k) => (mark ? (k === 1 ? 0.46 : 0.27) : 0.54 + r()))
      const sum = lots.reduce((a, b) => a + b, 0)
      const left = i * AX + 17
      let cursor = left
      for (let k = 0; k < n; k++) {
        const width = (lots[k] * 138) / sum
        const start = cursor
        cursor += width
        const isStart = i === -1 && j === -1 && k === 2
        const special = mark && (mark[0] === 'Launch' ? isStart : k === 1) ? mark : undefined
        const split = !special && width < 40 && r() > 0.46 + density * 0.41
        for (let row = 0; row < (split ? 2 : 1); row++) {
          const lotSeed = Math.floor(r() * 1e8),
            rand = random(lotSeed)
          const landmark = special?.[0] || ''
          const gap = isStart ? 0 : rand() > 0.83 ? 3.4 : 0.12
          const w = width - gap,
            x = start + width * 0.5
          const d = split ? 28 : 62,
            z = j * AZ + (split ? (row === 0 ? 25 : 59) : 42)
          // Alternate tall street corners even outside the two downtown clusters.
          // Lower shoulders open diagonal views between the rows of towers.
          const corner = k === 0 || k === n - 1
          const avenue = i + +(k === n - 1)
          const spine = corner && (avenue + j + row) % 3 !== 0
          const tower = spine || (!split && rand() < 0.31 + 0.55 * density)
          const scale = 0.66 + 0.34 * density
          let h = tower ? (125 + rand() * 125 + rand() * density * 77) * scale : 17 + rand() * 58 + density * 30
          if (split || width < 21) h *= 0.74
          // Adjacent blocks agree on which side carries the high anchor. A
          // continuous route through a residential district can still have low roofs.
          if (corner && (avenue !== 0 || j < -18 || j > 3) && (k === 0) === ((avenue + j) % 2 === 0)) {
            const peak = random((j + 91) * 71237 + (avenue + 16) * 24997)()
            h = Math.max(h, 176 + peak * 70 + (width > 23 && !split ? 72 * peak ** 3 : 0))
          }
          if (corner && avenue === 0) {
            const west = i === -1
            if (j === 2) h = west ? 354 : 368
            if (j === 1) h = west ? 203 : 236
            if (j === 0) h = west ? 227 : 253
            if (j === -1 && !west) h = 191
            if (j === -2) h = west ? 245 : 219
            if (j === -3) h = west ? 173 : 267
            if (j === -4) h = west ? 304 : 190
          }
          if (special) h = special[2]
          let style =
            special?.[1] ??
            (h > 77
              ? [2, 3, 3, 4, 5, 6, 2, 3, 4, 5, 9][Math.floor(rand() * 11)]
              : [0, 0, 7, 1, 0, 1, 6, 7, 4][Math.floor(rand() * 9)])
          if (j === 2 && avenue === 0 && corner) style = i === 0 ? Style.Steel : Style.Glass
          if (i === 0 && k === 0 && j === -1) style = Style.Band
          if (i === 0 && k === 0 && j === -2) style = Style.Steel
          const swatches = palette[style],
            color = swatches[Math.floor(rand() * swatches.length)]
          const floor = style === Style.Brick ? 3.17 : style === Style.Deco ? 3.78 : 3.45 + rand() * 0.65
          const lot: Lot = {
            x,
            z,
            w,
            d,
            h,
            style,
            seed: lotSeed,
            color,
            tiers: [],
            plant: [],
            landmark,
            front: row === 1 ? 1 : -1,
            tower: h < 125 && rand() < 0.43 && !isStart,
            billboard: i >= -2 && i < 1 && j >= 1 && j < 6 && rand() > 0.38,
          }
          block.lots.push(lot)
          const tier = (base: number, top: number, tw: number, td: number, ox = 0, oz = 0, st = style) => {
            const mass = {
              x: x + ox,
              z: z + oz,
              w: tw,
              d: td,
              y: base,
              h: top - base,
              style: st,
              color,
              seed: lotSeed,
              floor,
            }
            lot.tiers.push(mass)
            solid(
              solids,
              mass.x,
              base,
              mass.z,
              tw,
              mass.h,
              td,
              [3, 4, 5, 6].includes(st) ? 'glass' : st === 0 ? 'brick' : 'stone',
            )
          }
          if (style === Style.Deco || landmark === 'Civic') {
            tier(0, h * 0.21, w, d)
            tier(h * 0.21, h * 0.28, w * 0.92, d * 0.87)
            tier(h * 0.28, h * 0.35, w * 0.86, d * 0.8)
            tier(h * 0.35, h * 0.79, w * 0.72, d * 0.66)
            tier(h * 0.79, h * 0.86, w * 0.63, d * 0.57)
            tier(h * 0.86, h * 0.91, w * 0.55, d * 0.53)
            tier(h * 0.91, h * 0.96, w * 0.47, d * 0.45)
            tier(h * 0.96, h, w * 0.39, d * 0.34)
            if (landmark === 'Empire' || landmark === 'Chrysler' || landmark === 'Torch') {
              for (let u = 0; u < 5; u++)
                tier(h + u * 3, h + (u + 1) * 3, 21 - u * 2.45, 19 - u * 2, 0, 0, Style.Crown)
              tier(h + 15, h + 36, 6, 6, 0, 0, Style.Crown)
              tier(h + 36, h + 51, 3, 3, 0, 0, Style.Crown)
              tier(h + 51, h + 77, 0.8, 0.8, 0, 0, Style.Crown)
            }
          } else if (isStart || h < 32) {
            tier(0, h, w, d)
          } else if (landmark === 'Harbor') {
            for (let m = 0; m < 14; m++) tier((h * m) / 14, (h * (m + 1)) / 14, w - m * 1.45, d - m * 1.45)
            tier(h, h + 89, 2.1, 2.1, 0, 0, Style.Crown)
          } else {
            const plinth = Math.min(h * 0.38, 10 + rand() * 28)
            const cut = rand() > 0.56 ? 0.85 : 0.995,
              cd = rand() < 0.5 ? 0.72 : 0.93
            tier(0, plinth, w, d)
            const end = rand() < 0.46 ? h : h * 0.9
            tier(plinth, end, w * cut, d * cd, (rand() - 0.5) * w * (1 - cut), (rand() - 0.5) * d * (1 - cd))
            if (end < h) {
              if (h > 150 && lotSeed % 3 === 1) {
                // Asymmetric, receding roofline with a continuous spine on one edge.
                for (let m = 0; m < 4; m++) {
                  const inset = (m + 1) * 0.13
                  tier(
                    end + ((h - end) * m) / 4,
                    end + ((h - end) * (m + 1)) / 4,
                    w * cut * (1 - inset),
                    d * cd * 0.94,
                    (k % 2 ? -1 : 1) * inset * w * cut * 0.46,
                  )
                }
              } else tier(end, h, w * cut * 0.8, d * cd * 0.78)
            }
          }
          const roof = lot.tiers.at(-1)!
          if (roof.w < 7) continue
          const layout = random(lotSeed ^ 1231)
          const units = Math.min(5, Math.ceil((roof.w * roof.d) / (386 + layout() * 542)))
          const mount = layout() < 0.5 && !lot.tower && !isStart ? -1 : 1
          const bank = layout() < 0.5 ? -1 : 1
          const vColor = [0x777b7c, 0x8f8d88, 0x9d9c95, 0xb6b4a9][Math.floor(layout() * 4)]
          for (let u = 0; u < units; u++) {
            const pw = Math.min(roof.w * 0.33, 3 + rand() * 5),
              pd = Math.min(roof.d * (u === 0 ? 0.31 : 0.165), 4 + rand() * 6)
            const px = roof.x + mount * (u === 0 ? -0.17 : 0.18) * roof.w,
              pz = roof.z + (u === 0 ? -0.16 : bank * ((u - units / 2) * 0.185 + 0.032)) * roof.d
            const ph = u === 0 ? 3 + rand() * 3 : 1 + rand() * 1.4
            lot.plant.push({
              x: px,
              y: h,
              z: pz,
              w: pw,
              h: ph,
              d: pd,
              style: Style.Crown,
              color: u === 0 ? 0x918579 : vColor,
              seed: lotSeed + u,
              floor: 2,
            })
            solid(solids, px, h, pz, pw, ph, pd, 'metal')
          }
          if (lot.tower) {
            const tx = roof.x - roof.w * 0.23,
              tz = roof.z + roof.d * 0.23
            // Water tank sits on a real steel frame. Its cap and the four legs catch a line.
            solid(solids, tx, h + 3, tz, 4.65, 5.65, 4.65, 'wood')
            for (const dx of [-1.88, 1.88])
              for (const dz of [-1.88, 1.88]) solid(solids, tx + dx, h, tz + dz, 0.19, 3, 0.19, 'metal')
          }
        }
      }
    }
  }
  solid(solids, -13.8, 147.5, -18, 6.4, 0.5, 13, 'metal')
  const bridges: { x: number; y: number; z: number; w: number; d: number; open: boolean }[] = []
  const grid = new Map(blocks.map((b) => [b.j * 32 + b.i, b]))
  for (const b of blocks) {
    const left = grid.get(b.j * 32 + b.i - 1)?.lots.at(-1)
    const right = b.lots[0]
    if (!left || !right || left.d < 60 || right.d < 60) continue
    const open = b.i === 0 && b.j === 2
    const midtown = b.i === 0 && b.j === -4
    const limit = Math.min(left.h, right.h)
    if (!open && !midtown && (limit < 96 || b.seed % 4 !== 0 || (b.i === 0 && b.j >= -5 && b.j <= 3))) continue
    const y = open ? overlook.deck : midtown ? 174 : Math.floor(limit * (0.45 + (b.seed % 31) * 0.01))
    const at = (lot: Lot) => lot.tiers.find((t) => t.y + t.h > y)!
    const a = at(left),
      c = at(right)
    const start = a.x + a.w / 2 - 0.5,
      end = c.x - c.w / 2 + 0.5
    const x = (start + end) / 2,
      w = end - start,
      z = left.z,
      d = open ? overlook.depth : 5.4
    bridges.push({ x, y, z, w, d, open })
    if (open) {
      const lip = z - d / 2
      solid(solids, 0, y, lip + 0.7, 0.66, overlook.mast, 0.74, 'metal')
      solid(solids, 0, y + overlook.mast - 0.38, lip + 0.7, 2.4, 0.38, 1.4, 'metal')
      for (const endX of [start, end])
        for (let k = 1; k < 8; k++)
          solid(solids, (endX * k) / 8, y, lip + 0.7, 0.085, (overlook.mast - 1) * (1 - k / 8), 0.085, 'metal')
    }
    solid(solids, x, y - (open ? 1.6 : 5.6), z, w, open ? 1.6 : 5.6, d, 'metal')
  }
  const beacons: { x: number; z: number; h: number; lot: Lot }[] = []
  for (const { lots } of blocks)
    for (const lot of lots) {
      if (lot.h < 223 || lot.seed % 3 === 1) continue
      const roof = lot.tiers.at(-1)!
      if (roof.w < 9) continue
      const h = 7 + (lot.seed % 22),
        x = roof.x + roof.w * 0.33,
        z = roof.z + roof.d * 0.31
      beacons.push({ lot, x, z, h })
      solid(solids, x, lot.h, z, 0.29, h, 0.29, 'metal')
    }
  const rails = [-14, -9, -3, 1, 8, 15, 23, 31, 39].map((row, i) => {
    const half = row > 33 ? 5 : row > 15 ? 7 : 8
    const offset = row < 16 ? 0 : Math.round(-Math.min(2, (row - 16) / 10))
    const start = (-half + offset) * AX + 30,
      end = (half + offset) * AX - 30
    const z = row * AZ,
      y = [29, 45, 32, 39, 25, 44, 30, 41, 28][i]
    const piers: number[] = []
    // Segment long girders so both targeting and rope wrapping stay local.
    for (let x = start; x < end; x += AX) {
      const w = Math.min(end - x, AX)
      solid(solids, x + w / 2, y - 2.3, z, w, 2.3, 3.6, 'metal')
      for (const dx of [0, 56, 112]) {
        piers.push(x + dx)
        for (const side of [-1, 1]) solid(solids, x + dx, 0, z + 8.4 * side, 1.45, y - 3, 1.36, 'stone')
        solid(solids, x + dx, y - 3.2, z, 1.7, 1, 18, 'metal')
      }
    }
    return { start, end, z, y, piers }
  })
  return { blocks, solids, bridges, rails, beacons }
}
