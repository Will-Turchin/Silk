import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MeshBasicMaterial, PerspectiveCamera, Ray, Scene, Vector3 as V } from 'three'
import { Player, World, Web, STEP, EYE, defaults, type Controls, type Solid } from '../src/physics/index.ts'
import { plan, spawn } from '../src/world/plan.ts'
import { Lighting } from '../src/render/light.ts'
import { Harbor } from '../src/world/harbor.ts'

function box(x: number, y: number, z: number, w: number, h: number, d: number, material = 'glass'): Solid {
  return { min: new V(x, y, z), max: new V(x + w, y + h, z + d), material }
}
const idle = (): Controls => ({
  look: new V(0, 0, -1),
  forward: 0,
  right: 0,
  leftWeb: false,
  rightWeb: false,
  jump: false,
  dive: false,
  retract: false,
})
const canyon = [box(-45, 0, -200, 28, 180, 400), box(17, 0, -200, 28, 190, 400)]
const near = (u: number, v: number, eps = 1e-7) => assert.ok(Math.abs(u - v) < eps, [u, v].join(' vs '))

test('traffic hulls stop a fast sweep, support landings and cannot catch a web', () => {
  const world = new Player([]).world
  world.vehicles = [box(-1, 0, -2, 2, 3.2, 4, 'metal')]
  const pos = new V(0, 2, 9)
  assert.equal(world.raycast(pos, new V(0, 2, -12)), null)
  const hit = world.move(pos, new V(0, 0, -160), 0.1)
  assert.ok(hit.wallSpeed >= 160 && pos.z > 2)
  pos.set(0, 12, 0)
  assert.ok(world.move(pos, new V(0, -120, 0), 0.1).grounded)
  near(pos.y, 3.2 + EYE, 0.001)
  world.vehicles = []
  assert.ok(!world.move(pos, new V(0, -1, 0), 0.1).grounded)
})

test('attachment is impulse-free and constraint forces preserve tangential momentum', () => {
  const p = new Player(canyon)
  p.warp(new V(0, 90, 0), new V(7, -55, -13))
  const c = { ...idle(), leftWeb: true }
  const initial = p.velocity.clone()
  p.advance(0, c)
  const w = p.webs[0]!
  assert.deepEqual(p.velocity, initial)
  const radius = p.position.clone().sub(w.anchor)
  const momentum = radius.clone().cross(initial)
  assert.ok(initial.dot(radius) > 0)
  w.pull(p.position, p.velocity, defaults, STEP / 2)
  assert.ok(p.velocity.length() < initial.length())
  near(radius.clone().cross(p.velocity).distanceTo(momentum), 0)
})

test('slack never pushes, and releasing a loaded web does not reset velocity', () => {
  const p = new Player(canyon)
  p.warp(new V(0, 68, 0), new V(-2, -30, -6))
  p.advance(0.25, { ...idle(), rightWeb: true })
  const w = p.webs[1]!
  assert.ok(w.tension > 0)
  const before = p.velocity.clone()
  w.length += 5
  w.pull(p.position, p.velocity, defaults, STEP)
  near(w.tension, 0)
  assert.deepEqual(before, p.velocity)
  w.length -= 5
  p.advance(0, idle())
  assert.equal(p.webs[1], null)
  assert.equal(p.events[0].kind, 'release')
  assert.deepEqual(before, p.velocity)
})

test('conservative pendulum trades height for speed and retains mechanical energy over 100 s', () => {
  const p = new Player([])
  Object.assign(p.tuning, { damping: 0, drag: 0, assist: 0 })
  p.warp(new V(0, 90, 0), new V(0, -2, -27))
  const w = (p.webs[0] = new Web(p.position, new V(-10, 145, -30), 'stone'))
  const c = { ...idle(), leftWeb: true }
  const stretch = () => Math.max(0, p.position.distanceTo(w.anchor) - w.length)
  const energy = () => p.position.y * p.tuning.gravity + p.velocity.lengthSq() / 2 + 220 * stretch() ** 2
  const initial = energy()
  let drift = 0,
    peak = 0,
    extension = 0
  for (let i = 0; i < 12000; i++) {
    p.advance(STEP, c)
    drift = Math.max(drift, Math.abs(energy() - initial) / initial)
    peak = Math.max(peak, p.velocity.length())
    extension = Math.max(extension, stretch())
  }
  assert.ok(drift < 0.003)
  assert.ok(peak > 30)
  assert.ok(extension < 0.8)
})

test('identical elapsed-time controls at 24, 30, 60, 120 and 144 Hz give identical physical states', () => {
  const run = (fps: number) => {
    const p = new Player(canyon)
    p.warp(new V(0, 90, 0), new V(0, -16, -10))
    for (let frame = 0; frame < 4 * fps; frame++) {
      const time = frame / fps
      p.advance(1 / fps, {
        ...idle(),
        forward: 1,
        leftWeb: time >= 0.5 && time < 2.5,
        rightWeb: time >= 3,
        dive: time < 0.5,
        retract: time > 1.49999 && time < 2,
      })
    }
    return [p.position, p.velocity, p.grounded, p.webs.map((w) => w?.length)]
  }
  for (const fps of [24, 30, 60, 144]) assert.deepEqual(run(fps), run(120))
})

test('swept body collides with thin beams at extreme speed, preserves slide and remains outside', () => {
  const beam = box(-15, 10, -8, 30, 2, 0.025, 'steel')
  const w = new World([beam])
  const pos = new V(0, 13, 0),
    v = new V(50, 0, -2000)
  const contact = w.move(pos, v, STEP)
  assert.equal(contact.wall, 'steel')
  near(contact.wallSpeed, 2000)
  assert.ok(pos.z > -8 + 0.42)
  near(v.x, 50)
  near(pos.x, 50 * STEP)
  pos.set(0, 22, -8)
  v.set(0, -4000, 0)
  assert.ok(w.move(pos, v, STEP).grounded)
  near(pos.y, 12 + EYE, 0.001)
  near(v.y, 0)
})

test('walking climbs shallow approach steps but respects overhead obstructions', () => {
  const steps = Array.from({ length: 8 }, (_, i) => box(-2, 0, -i - 1, 4, (i + 1) / 4, 1))
  const p = new Player(steps)
  p.warp(new V(0, EYE, 1))
  const c = { ...idle(), forward: 1 }
  for (let i = 0; i < 105; i++) p.advance(STEP, c)
  assert.ok(p.position.y >= EYE + 1.7)
  const q = new Player([...steps, box(-2, 2, -1, 4, 1, 1)])
  q.warp(new V(0, EYE, 1))
  for (let i = 0; i < 105; i++) q.advance(STEP, c)
  assert.ok(q.position.z > 0)
})

test('launch from and recover to actual clear rooftops, including a jump on the first frame', () => {
  const p = new Player([box(-10, 0, -10, 20, 60, 20), box(-3, 60, -3, 6, 2, 6, 'metal')])
  p.warp(new V(0, EYE, 12))
  p.rescue()
  near(p.position.y, 60 + EYE)
  p.advance(1 / 30, { ...idle(), jump: true })
  assert.ok(p.velocity.y > 9)
  for (let i = 0; i < 280; i++) p.advance(STEP, idle())
  assert.ok(p.grounded)
  near(p.position.y, 60 + EYE, 0.001)
})

test('preferred hands target opposite visible surfaces and an aimed ray catches a thin obstruction', () => {
  const p = new Player(canyon)
  p.warp(new V(0, 64, 0))
  const c = idle()
  const left = p.preview(c.look, -1)!,
    right = p.preview(c.look, 1)!
  near(left.x, -17)
  near(right.x, 17)
  assert.ok(left.y > 64 && right.y > 64 && left.z < 0 && right.z < 0)
  const q = new Player([...canyon, box(-1, 83.9, -20.1, 2, 0.2, 0.2, 'steel')])
  q.warp(p.position)
  q.advance(STEP, { ...c, look: new V(0, 1, -1).normalize(), leftWeb: true })
  assert.equal(q.webs[0]?.material, 'steel')
  assert.equal(new Player([]).preview(c.look, -1), null)
})

test('corner contacts wrap both obstructed faces, then unwrap with line of sight', () => {
  const world = new World([box(-1, 0, -1, 2, 30, 2)])
  const start = new V(-4, 20, 0),
    target = new V(4, 20, 0)
  const w = new Web(start, target, 'metal')
  assert.ok(w.route(world, start))
  assert.equal(w.points.length, 3)
  for (let i = 0; i < w.points.length; i++) {
    assert.equal(world.raycast(i ? w.points[i - 1] : start, w.points[i]), null)
  }
  assert.ok(w.route(world, new V(3, 23, 0)))
  assert.equal(w.points.length, 1)
  near(w.freeLength, w.length)
})

test('dual ropes retract independently, stall under load and survive ten minutes of fixed steps', () => {
  const p = new Player(canyon)
  p.warp(new V(0, 90, 0))
  const c = { ...idle(), leftWeb: true, rightWeb: true, retract: true }
  p.advance(0, c)
  const lengths = p.webs.map((w) => w!.length)
  for (let i = 0; i < 72000; i++) {
    p.advance(STEP, c)
    assert.ok(p.velocity.length() < 100)
    assert.ok(p.position.y >= EYE)
    for (const w of p.webs) {
      assert.ok(w && w.tension >= 0 && w.tension < 2000)
      assert.ok(w.freeLength >= 2.79)
    }
  }
  for (let i = 0; i < 2; i++) assert.ok(p.webs[i]!.length < lengths[i] - 20)
  p.advance(0, { ...c, leftWeb: false })
  assert.ok(!p.webs[0] && p.webs[1])
})

test('late dive catches choose a steeper real facade point and clear the street', () => {
  const p = new Player(canyon)
  p.warp(new V(0, 12, 0), new V(0, -68, -30))
  const c = { ...idle(), leftWeb: true, forward: 1 }
  let bottom = Infinity
  for (let i = 0; i < 90; i++) {
    p.advance(STEP, c)
    bottom = Math.min(bottom, p.position.y)
  }
  assert.ok(bottom > 4)
  assert.ok(p.velocity.z < -40)
  assert.ok(p.velocity.y > 0)
})

test('park water recovery permits flying over lakes and walking around their shores', () => {
  assert.equal(inLake(new V(21, EYE, -1856)), true)
  assert.equal(inLake(new V(21, 2, -1856)), false)
  assert.equal(inLake(new V(21, EYE, -1692)), false)
  assert.equal(inLake(new V(-39, EYE, -2602)), true)
  assert.equal(inLake(new V(125, EYE, -3135)), true)
})

test('stone bridge approaches support walking, real cable catches, and water-only recovery', () => {
  const { blocks, solids } = plan()
  const scene = new Scene()
  const light = new Lighting(scene, new PerspectiveCamera(), 1)
  const harbor = new Harbor(scene, light, blocks, solids, new MeshBasicMaterial())
  const p = new Player(solids)
  p.warp(new V(490, EYE, 3447))
  const c = { ...idle(), look: new V(1, 0, 0), forward: 1 }
  for (let i = 0; i < 3000; i++) {
    p.advance(STEP, c)
    assert.ok(!harbor.inRiver(p.position))
  }
  assert.ok(p.position.x > 731 && p.grounded)
  near(p.position.y, 27 + EYE, 0.001)
  p.warp(new V(715, 70, 3448))
  p.advance(STEP, { ...c, rightWeb: true, look: new V(1, 0.2, 0).normalize() })
  assert.equal(p.webs[1]?.material, 'metal')
  assert.ok(!harbor.inRiver(new V(900, 3, 3400)))
  assert.ok(harbor.inRiver(new V(900, EYE, 3400)))
})

test('deterministic launch, dive, recovery and repeated alternating swings on the playable city', (t) => {
  const { solids } = plan()
  function benchmark() {
    const p = new Player(solids)
    p.warp(spawn)
    const c = { ...idle(), forward: 1 }
    let attachments = 0,
      peak = 0,
      contacts = 0,
      flight = 0,
      bottom = Infinity,
      rise = 0
    const start = performance.now()
    for (let i = 0; i < 2400; i++) {
      c.look.set(i < 120 ? 0.08 : 0, -0.265, -1).normalize()
      c.jump = i >= 10 && i < 45
      c.dive = i > 110 && i < 380
      const phase = (i - 380) % 480
      c.leftWeb = i >= 380 && phase < 180
      c.rightWeb = i >= 380 && phase >= 240 && phase < 420
      p.advance(STEP, c)
      if (i >= 380 && i < 620) {
        bottom = Math.min(bottom, p.position.y)
        rise = Math.max(rise, p.position.y - bottom)
      }
      for (const e of p.events) {
        if (e.kind === 'attach') {
          attachments++
          const line = e.point.clone().lerp(p.position, -0.01)
          const hit = p.world.raycast(p.position, line)
          assert.ok(hit && hit.point.distanceTo(e.point) < 0.01)
        }
        if (e.kind === 'hit' || e.kind === 'land') contacts++
      }
      peak = Math.max(peak, p.velocity.length())
      if (!p.grounded) flight++
    }
    t.diagnostic(`2400 ticks in ${(performance.now() - start).toFixed(1)} ms excluding plan and index creation`)
    return { attachments, contacts, flight, peak, bottom, rise, north: spawn.z - p.position.z }
  }
  const result = benchmark()
  t.diagnostic(JSON.stringify(result))
  assert.deepEqual(result, benchmark())
  assert.ok(result.attachments >= 8)
  assert.ok(result.flight > 2000)
  assert.ok(result.peak > 70 && result.peak < 130)
  assert.ok(result.north > 1100, 'avoid reversing direction on a short line at speed')
  assert.equal(result.contacts, 0)
  assert.ok(result.bottom > 4 && result.bottom < 58)
  assert.ok(result.rise > 24)
})
import { inLake } from '../src/world/park.ts'

test('both hands honor the visible reticle on low, level and high faces even at speed', () => {
  const p = new Player([...canyon, box(-16, 0, -76, 32, 180, 6)])
  const eye = new V(0, 81, 0)
  for (const aim of [new V(17, 51, -31), new V(-17, 81, -26), new V(12, 84, -70), new V(-10, 129, -70)]) {
    for (const side of [-1, 1] as const) {
      p.warp(eye, new V(-18, -42, -65))
      const look = aim.clone().sub(eye).normalize()
      const input = { ...idle(), look, leftWeb: side < 0, rightWeb: side > 0 }
      assert.ok(p.preview(look, side)!.distanceTo(aim) < 1e-6)
      p.advance(STEP, input)
      assert.ok(p.webs[side < 0 ? 0 : 1]!.anchor.distanceTo(aim) < 1e-6)
    }
  }
})

test('reticle and fired anchors agree through camera lag, even on a thin beam', () => {
  const p = new Player([...canyon, box(-6, 68, -93, 12, 0.14, 1, 'metal')])
  p.warp(new V(0, 68, 0), new V(0, -45, -77))
  const eye = new V(0.03, 68.4, 0.47)
  const aim = new V(-3, 68.07, -92)
  p.sight = new Ray(eye, aim.clone().sub(eye).normalize())
  const input = { ...idle(), rightWeb: true }
  const preview = p.preview(input.look, 1)!
  p.advance(0, input)
  assert.ok(p.webs[1]!.anchor.distanceTo(aim) < 1e-6)
  assert.deepEqual(p.webs[1]!.anchor, preview)
  p.sight = new Ray(eye, new V(1, 0, -1).normalize())
  p.advance(0, { ...input, leftWeb: true })
  assert.equal(p.webs[0]?.anchor.x, 17)
  assert.ok(p.webs[1]!.anchor.distanceTo(aim) < 1e-6)
  p.warp(new V(0, 120, 0))
  assert.equal(p.sight, undefined)
})

test('strict aiming leaves open sky and out-of-range shots empty, then takes the first visible hit immediately', () => {
  const p = new Player([...canyon, box(-10, 0, -225, 20, 180, 10), box(8, 30, -19, 1, 75, 6, 'metal')])
  p.warp(new V(0, 68, 0))
  p.assistMisses = false
  const input = { ...idle(), leftWeb: true }
  assert.equal(p.preview(input.look, -1), null)
  p.advance(STEP, input)
  assert.equal(p.webs[0], null)
  input.look.set(1, 0, -2).normalize()
  p.advance(STEP, input)
  assert.equal(p.events[0]?.material, 'metal')
  near(p.events[0].point.x, 8)
  near(p.events[0].point.z, -16)
})
