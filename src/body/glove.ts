import { Pattern, fabric, knit, rubber, leather, carbon, ivory, titanium, flare, glow, hem } from './pattern'

export const upper = 0.315,
  lower = 0.295
const wrist = 610

function sleeve(p: Pattern, arm: number, fore: number) {
  p.loft(
    arm,
    fabric,
    [
      [-62, 1, 1],
      [-48, 51, 52],
      [-10, 77, 77],
      [56, 72, 78],
      [122, 64, 71, -2, -8],
      [209, 57, 65, 1, -6],
      [266, 48, 53, 2, -2],
      [308, 45, 46, 2, 3, 0.35],
      [327, 47, 44, 1, 2, 0.7],
      [347, 46, 43, 0, 0, 1],
    ],
    20,
    1,
    fore,
  )
  p.loft(
    fore,
    knit,
    [
      [309, 40, 39],
      [340, 48, 46],
      [378, 54, 52],
      [421, 56, 51, -2, -3],
      [471, 50, 46, -1, -3],
      [521, 42, 38],
      [554, 39, 34],
      [594, 34, 28],
      [614, 32, 27],
    ],
    24,
  )
  // Forearm reinforcement, welt and articulated cuff.
  p.loft(
    fore,
    rubber,
    [
      [402, 48, 47, -1, -2],
      [413, 57, 53, -2, -3],
      [434, 56, 52, -1, -3],
      [482, 50, 47, 0, -3],
      [542, 42, 37],
      [562, 41, 36],
      [566, 39, 34],
    ],
    24,
    0.9,
  )
  p.loft(
    fore,
    carbon,
    [
      [405, 4, 6, -20, 40],
      [439, 24, 13, -13, 39],
      [516, 36, 18, 0, 24],
      [555, 34, 15, 0, 23],
      [560, 26, 9, 0, 20],
    ],
    24,
    0.74,
  )
  p.loft(
    fore,
    ivory,
    [
      [428, 1, 1, -17, 44],
      [458, 16, 6, -9, 44],
      [531, 30, 10, 0, 32],
      [546, 28, 8, 0, 32],
      [552, 22, 6, 0, 30],
    ],
    20,
    0.64,
  )
  p.strip(fore, flare, [-11, 50, 458], [11, 42.3, 545], 2.2, 1.5)
  for (const s of [-1, 1]) {
    p.strip(fore, leather, [s * 43, 29, 418], [s * 33, 21, 554], 4, 3)
    for (let k = 0; k < 22; k++) {
      const x = s * (46 - k * 0.49),
        y = 30 - k * 0.37,
        z = 420 + k * 6
      p.strip(fore, hem, [x, y, z], [x - 0.32 * s, y - 0.24, z + 3.5], 0.7, 0.73, 5)
    }
  }
  p.loft(
    fore,
    rubber,
    [
      [545, 39, 34],
      [549, 44, 38],
      [557, 45, 39],
      [584, 40, 35],
      [589, 36, 30],
    ],
    24,
    0.81,
  )
  p.loft(
    fore,
    flare,
    [
      [551, 44, 38],
      [552, 46, 40],
      [558, 46, 40],
      [559, 44, 38],
    ],
    24,
    0.81,
  )
  p.loft(
    fore,
    leather,
    [
      [563, 43, 38],
      [566, 45, 39],
      [579, 43, 37],
      [581, 40, 35],
    ],
    24,
    0.8,
  )
  p.loft(
    fore,
    titanium,
    [
      [578, 42, 36],
      [579, 43.5, 37.5],
      [581, 43, 37],
      [582, 40, 35],
    ],
    24,
    0.79,
  )
  for (let i = 0; i < 3; i++) {
    const z = 569 + i * 3
    p.strip(fore, ivory, [6 - i * 6, 39, z - 1], [5 - i * 6, 39, z + 2], 1.2, 0.7)
  }
}

function glove(p: Pattern, fore: number, hand: number) {
  // The palm narrows behind the thenar pad and broadens across the metacarpals.
  p.loft(
    fore,
    fabric,
    [
      [580, 33, 29],
      [600, 36, 28, 0, 0, 0.24],
      [610, 36, 27, 0, 0, 0.5],
      [625, 39, 26, 1, -1, 0.83],
      [642, 45, 26, 2, -2, 1],
      [662, 49, 25, 1, -1, 1],
      [681, 50.5, 22, 0, 1, 1],
      [697, 50, 19, 0, 2, 1],
      [706, 42, 15, 4, 2, 1],
      [712, 24, 10, 10, 2, 1],
      [713, 2, 2, 10, 2, 1],
    ],
    24,
    0.76,
    hand,
  )
  p.loft(hand, leather, [
    [623, 18, 9, 11, -11],
    [637, 26, 16, 15, -13],
    [652, 25, 17, 20, -15],
    [676, 17, 8, 21, -16],
    [686, 1, 1, 18, -14],
  ])
  p.loft(hand, rubber, [
    [627, 5, 7, -28, -11],
    [652, 14, 11, -33, -11],
    [684, 16, 9, -33, -10],
    [698, 4, 4, -33, -8],
  ])
  for (let i = 0; i < 3; i++) {
    const z = 595 + i * 7
    p.loft(
      i < 2 ? fore : hand,
      rubber,
      [
        [z, 34, 27],
        [z + 2, 37, 29],
        [z + 6, 34, 27],
      ],
      20,
      0.86,
    )
  }
  // Floating enamel scales, a ridge above each extensor tendon.
  for (const [x, y, z, r] of fingers) {
    p.loft(
      hand,
      carbon,
      [
        [638, 1, 1, x * 0.69, 16],
        [664, r * 0.74, 5, x * 0.88, 18],
        [z - 8, r, 8, x, 16 + y * 0.76],
        [z + 3, r * 0.82, 7, x, 13 + y * 0.76],
        [z + 6, 0.1, 0.1, x, y + 12],
      ],
      12,
      0.8,
    )
    p.loft(
      hand,
      leather,
      [
        [674, r * 0.32, 2, x * 0.94, 20 + y * 0.8],
        [z - 9, r * 0.83, 5, x, 20 + y * 0.8],
        [z - 3, r * 0.79, 5, x, 19 + y * 0.8],
        [z + 1, r * 0.35, 3, x, y + 15],
      ],
      12,
      0.83,
    )
  }
  // Offset, bevelled dorsal plate. The thin split path is the suit insignia.
  p.loft(
    hand,
    rubber,
    [
      [609, 19, 6, 0, 23],
      [625, 36, 9, 0, 21],
      [659, 40, 8, 0, 20],
      [681, 32, 7, 3, 20],
      [686, 21, 4, 6, 18],
    ],
    20,
    0.66,
  )
  p.loft(
    hand,
    ivory,
    [
      [610, 13, 2, -1, 29],
      [628, 33, 5, 0, 26],
      [654, 36, 6, 0, 25],
      [674, 31, 5, 3, 24],
      [679, 18, 3, 6, 22],
    ],
    20,
    0.67,
  )
  p.loft(
    hand,
    carbon,
    [
      [613, 9, 2, -1, 29.5],
      [631, 27, 5, 0, 28],
      [651, 30, 5, 0, 28],
      [671, 22, 5, 4, 25],
      [675, 9, 2, 6, 24],
    ],
    20,
    0.63,
  )
  p.strip(hand, flare, [-7, 32, 619], [14, 33, 641], 1.75, 1.35)
  p.strip(hand, flare, [14, 33, 639], [-6, 33, 648], 2.15, 1.35)
  p.strip(hand, ivory, [-12, 32, 628], [4, 33, 642], 1.45, 1)
  p.strip(hand, ivory, [4, 33, 640], [-12, 33, 648], 1.8, 1)
  // Emitter outlet. The world strand begins at its upper lip.
  p.loft(
    hand,
    titanium,
    [
      [648, 4, 1, 0, 32],
      [655, 17, 6, 0, 32],
      [666, 15, 8, 0, 32],
      [670, 11, 6, 0, 32],
      [671, 3, 2, 0, 32],
    ],
    16,
    0.75,
  )
  p.loft(
    hand,
    rubber,
    [
      [653, 6, 1, 0, 36],
      [660, 12, 5, 0, 36],
      [669, 11, 6, 0, 36],
      [672, 9, 5, 0, 36],
      [673, 0.1, 0.1, 0, 36],
    ],
    16,
    0.72,
  )
  p.strip(hand, glow, [0, 40, 659], [0, 41, 671], 6.5, 2)
  for (const s of [-1, 1]) {
    p.strip(hand, flare, [s * 30, 21, 625], [s * 43, 15, 677], 2.1, 1.9)
    for (let k = 0; k < 11; k++) {
      const x = s * (34 + k * 1.15),
        y = 17 - k * 0.62,
        z = 624 + k * 5
      p.strip(hand, hem, [x, y, z], [x + s * 0.6, y - 0.38, z + 3], 0.58, 0.67, 5)
    }
  }
}

// Knuckles have independent root offsets, taper, and phalanx lengths.
const fingers = [
  [37, 1, 702, 12.4, 43, 26, 23],
  [11, 3, 705, 13, 46, 29, 24],
  [-15, 2, 701, 12, 43, 26, 22],
  [-38, -2, 692, 10.6, 35, 21, 21],
  [37, -13, 646, 16, 31, 32, 28],
]
function digit(p: Pattern, hand: number, i: number) {
  const [x, y, z, r, l, m, n] = fingers[i]
  const a = p.pivot(hand, x, y, z),
    b = p.pivot(a, x, y, z + l),
    c = p.pivot(b, x, y, z + l + m)
  const q = z + l,
    t = q + m,
    tip = t + n
  p.loft(
    a,
    i === 0 || i === 4 ? flare : fabric,
    [
      [z - 15, r * 0.24, r * 0.4, x, y],
      [z - 8, r, r * 1.12, x, y],
      [z + 5, r, r * 1.13, x, y],
      [z + l * 0.6, r * 0.93, r, x, y],
      [q - 7, r * 0.89, r * 0.97, x, y, 0.08],
      [q, r * 0.91, r, x, y, 0.5],
      [q + 7, r * 0.87, r * 0.92, x, y, 0.92],
      [t - 4, r * 0.8, r * 0.87, x, y, 1],
    ],
    14,
    0.89,
    b,
  )
  p.loft(
    b,
    flare,
    [
      [t - 13, r * 0.77, r * 0.83, x, y],
      [t - 8, r * 0.87, r * 0.92, x, y],
      [t, r * 0.83, r * 0.92, x, y, 0.5],
      [t + 7, r * 0.8, r * 0.87, x, y, 0.92],
      [tip - 8, r * 0.74, r * 0.82, x, y, 1],
      [tip - 3, r * 0.58, r * 0.64, x, y, 1],
      [tip - 1, r * 0.33, r * 0.4, x, y, 1],
      [tip, 0.1, 0.1, x, y, 1],
    ],
    14,
    0.84,
    c,
  )
  p.loft(
    a,
    leather,
    [
      [z + 1, r * 0.45, 2, x, y + 0.92 * r],
      [z + 8, r * 0.83, r * 0.36, x, y + 0.9 * r],
      [q - 11, r * 0.74, r * 0.32, x, y + 0.82 * r],
      [q - 6, r * 0.43, 2, x, y + 0.83 * r],
    ],
    12,
    0.78,
  )
  p.loft(
    a,
    i === 0 || i === 4 ? flare : carbon,
    [
      [z + 9, r * 0.74, r * 0.18, x, y + 1.02 * r],
      [z + 12, r * 0.8, r * 0.32, x, y + r],
      [q - 13, r * 0.71, r * 0.25, x, y + 0.95 * r],
      [q - 10, r * 0.46, 1, x, y + 0.96 * r],
    ],
    12,
    0.76,
  )
  // Gussets and ribbing bend across each hinge.
  for (let k = -4; k <= 4; k += 4) {
    const w = 0.5 + k / 16
    p.loft(
      a,
      rubber,
      [
        [q + k - 2, r * 0.76, r * 0.89, x, y, w - 0.125],
        [q + k, r * 0.94, r * 1.08, x, y, w],
        [q + k + 2, r * 0.78, r * 0.89, x, y, w + 0.125],
      ],
      12,
      1,
      b,
    )
  }
  p.loft(
    b,
    flare,
    [
      [q + 7, r * 0.84, r * 0.9, x, y],
      [q + 9, r * 0.9, r * 0.99, x, y],
      [t - 6, r * 0.86, r * 0.94, x, y],
      [t - 4, r * 0.8, r * 0.86, x, y],
    ],
    14,
    0.87,
  )
  p.loft(
    c,
    ivory,
    [
      [t + 1, r * 0.37, 1, x, y + r * 0.78],
      [t + 6, r * 0.74, r * 0.35, x, y + r * 0.69],
      [tip - 6, r * 0.66, r * 0.35, x, y + r * 0.57],
      [tip - 2, r * 0.39, r * 0.27, x, y + 0.4 * r],
      [tip, 1, 1, x, y + 0.22 * r],
    ],
    12,
    0.76,
  )
  p.strip(c, rubber, [x, y - 0.76 * r, t + 3], [x, y - 0.69 * r, tip - 5], r * 0.64, r * 0.23)
  return [p.bones[a], p.bones[b], p.bones[c]]
}

export function makeArm() {
  const p = new Pattern()
  const arm = p.pivot(-1, 0, 0, 0)
  const fore = p.pivot(arm, 0, 0, upper * 1000)
  const hand = p.pivot(fore, 0, 0, wrist)
  sleeve(p, arm, fore)
  glove(p, fore, hand)
  const digits = fingers.map((_, i) => digit(p, hand, i))
  return { p, digits }
}
