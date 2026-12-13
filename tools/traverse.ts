import { plan, spawn } from '../src/world/plan.ts'
import { Player, STEP } from '../src/physics/index.ts'
import { Vector3 } from 'three'
const { solids } = plan(),
  p = new Player(solids)
const c = {
  look: new Vector3(),
  jump: false,
  dive: false,
  forward: 1,
  right: 0,
  leftWeb: false,
  rightWeb: false,
  retract: false,
}
function trial(theta: number, pitch: number, offset: number, elapsed: number, aim: boolean, log = false) {
  p.warp(spawn)
  let hit = 0,
    low = 1e3,
    rise = 0,
    flight = 0,
    n = 0
  for (let i = 0; i < elapsed * 120; i++) {
    const phase = (i - offset) % 480
    c.look.set(i < 120 || !aim ? theta : 0, pitch, -1).normalize()
    c.jump = i >= 10 && i < 45
    c.dive = i > 110 && i < offset
    c.leftWeb = i >= offset && phase < 180
    c.rightWeb = i >= offset && phase >= 240 && phase < 420
    p.advance(STEP, c)
    if (i >= offset && i < offset + 240) {
      low = Math.min(low, p.position.y)
      rise = Math.max(rise, p.position.y - low)
    }
    if (!p.grounded) flight++
    for (const e of p.events) {
      if (e.kind === 'attach') n++
      if (e.kind === 'hit' || e.kind === 'land') hit++
      if (log && e.kind !== 'taut')
        console.log(
          i,
          e.kind,
          p.position.toArray().map(Math.round),
          e.point.toArray().map(Math.round),
          p.velocity.toArray().map(Math.round),
        )
    }
  }
  return [spawn.z - p.position.z, low, rise, hit, (100 * flight) / (elapsed * 120), n].map(Math.round)
}
console.log('north, first arc min, rise, contacts, % airborne, catches')
if (process.argv.includes('log')) trial(0.125, -0.265, 380, 20, true, true)
for (const yaw of [0, 0.04, 0.08, 0.1, 0.125, 0.15, 0.19, 0.22, 0.27, 0.3, 0.35, 0.4, 0.45]) {
  const series = [240, 300, 348, 380, 397, 410].map((offset) => trial(yaw, -0.265, offset, 10, false))
  console.log(
    yaw,
    trial(yaw, -0.265, 380, 20, true),
    ' no turn (6 timings)',
    series[0].map((_, i) => Math.round((series.reduce((n, s) => n + s[i], 0) / series.length) * 10) / 10),
  )
}
