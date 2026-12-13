import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Player, World } from '../src/physics/index.ts'
import { plan, spawn, AX, AZ } from '../src/world/plan.ts'
import { Flight, deck, edge, catchAt, release, end } from '../src/render/flight.ts'

const map = plan()
const world = new World(map.solids)
test('the opening clears the bridge, catches a real wall and arrives on the launch ledge', () => {
  const path = new Flight(world)
  const p = new Vector3()
  const length = path.at(catchAt, p).distanceTo(path.anchor)
  assert.equal(
    world.raycast(new Vector3(0, deck + 1, edge + 0.5), new Vector3(0, deck - 1, edge + 0.5))?.point.y,
    deck,
  )
  let bottom = Infinity
  const last = path.at(0, new Vector3())
  for (let frame = 1; frame <= end * 120; frame++) {
    const t = frame / 120
    path.at(t, p)
    assert.ok(p.distanceTo(last) < 1.65, 'continuous flight at ' + t)
    assert.equal(world.raycast(last, p), null, 'unobstructed path at ' + t)
    if (t >= catchAt && t <= release) {
      assert.ok(Math.abs(length - p.distanceTo(path.anchor)) < 1e-6)
      const hit = world.raycast(p, p.clone().lerp(path.anchor, 1.001))
      assert.ok(hit && hit.point.distanceTo(path.anchor) < 1e-6)
      bottom = Math.min(bottom, p.y)
    }
    last.copy(p)
  }
  path.at(end, p)
  assert.ok(bottom > 80 && bottom < 105)
  assert.ok(
    p
      .clone()
      .add(new Vector3(0, 0.73, 0))
      .distanceTo(spawn) < 1e-5,
  )
  assert.equal(world.raycast(p, p.clone().add(new Vector3(0, -2, 0)))?.point.y, 148)
})
test('elevated spans are web anchors with open air underneath', () => {
  assert.ok(map.bridges.length >= 60)
  assert.equal(map.rails.length, 9)
  for (const { x, y, z, open } of map.bridges) {
    const ray = world.raycast(new Vector3(x, y - 10, z), new Vector3(x, y + 1, z))
    assert.equal(ray?.solid.material, 'metal')
    assert.ok(Math.abs(ray!.point.y - (y - (open ? 1.6 : 5.6))) < 0.0001)
    assert.equal(world.raycast(new Vector3(x, y - 10, z - 8), new Vector3(x, y - 10, z + 8)), null)
  }
  for (const { start, z, y } of map.rails) {
    const x = start + 24
    assert.equal(world.raycast(new Vector3(x, y - 8, z), new Vector3(x, y + 1, z))?.solid.material, 'metal')
    assert.equal(world.raycast(new Vector3(x, 8, z - 5), new Vector3(x, 8, z + 5)), null)
  }
})
test('high catches are available across midtown and the outer avenues', (t) => {
  const player = new Player(map.solids),
    look = new Vector3(0, 0, -1)
  let clear = 0,
    total = 0
  for (let i = -5; i < 5; i++)
    for (let j = -16; j < 34; j += 2) {
      player.warp(new Vector3(i * AX, 150, j * AZ), new Vector3(0, 0, -27))
      if (Math.max(player.preview(look, -1)?.y ?? 0, player.preview(look, 1)?.y ?? 0) > 158) clear++
      total++
    }
  t.diagnostic(clear + '/' + total + ' intersections with an overhead catch at 150 m')
  assert.ok(clear >= 0.97 * total)
})
