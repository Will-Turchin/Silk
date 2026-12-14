// Bake the shared deterministic layout. Unity uses +Z north.
import { writeFileSync } from 'node:fs'
import { Scene, MeshBasicMaterial, Fog, Vector3, MathUtils } from 'three'
import { plan, AX, AZ, spawn } from '../src/world/plan'
import { Harbor } from '../src/world/harbor'
import type { Lighting } from '../src/render/light'

const { blocks, solids, rails } = plan()
const light = { uniforms: { night: { value: 1 } }, fog: new Fog(0, 0, 1500) } as Lighting
new Harbor(new Scene(), light, blocks, solids, new MeshBasicMaterial())
const key = (x: number, y: number, z: number) => [x, y, z].map((n) => n.toFixed(3)).join(',')
const tiers = new Map(
  blocks.flatMap((b) => b.lots.flatMap((l) => l.tiers.map((t) => [key(t.x, t.y, t.z), t] as const))),
)
const records: number[] = [spawn.x, spawn.y, -spawn.z, rails.length]
for (const r of rails) records.push(r.start, r.end, r.y, -r.z)
const rows = new Set(blocks.map((block) => block.j))
records.push(solids.length + blocks.length + rows.size * 2)
for (const { min, max, material } of solids) {
  const p = new Vector3().lerpVectors(min, max, 0.5)
  const d = new Vector3().subVectors(max, min)
  const tier = tiers.get(key(p.x, min.y, p.z))
  const style = tier?.style ?? (material === 'glass' ? 3 : material === 'brick' ? 0 : 10)
  const color = tier?.color ?? (material === 'wood' ? 0x945839 : material === 'brick' ? 0x955d49 : 0x77889a)
  records.push(p.x, p.y, -p.z, d.x, d.y, d.z, style, color)
}
for (const b of blocks)
  records.push((b.i + 0.5) * AX, -0.5, -(b.j + 0.5) * AZ, AX, 1, AZ, b.park ? 12 : 11, b.park ? 0x426849 : 0x484953)
for (const row of rows) {
  const east = 2230 - Math.round(MathUtils.smoothstep(row, 16, 40) * 12) * 68
  for (const x of [-2470 - 1032, east + 1032])
    records.push(x, -0.5, -(row + 0.5) * AZ, 2064, 1, AZ, 11, 0x615f58)
}
if (!records.every(Number.isFinite)) throw Error('Invalid city data')
writeFileSync('Unity/Assets/Resources/Manhattan.bytes', Buffer.from(new Float32Array(records).buffer))
console.log({ solids: solids.length, blocks: blocks.length, tiers: tiers.size })
