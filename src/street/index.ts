import * as T from 'three'
import { A, B, Batch, Block, key, random, surface, shadowMap, avenue, transverse, junction } from './model'
import { phase, light, Traffic } from './traffic'
import { Fleet } from './vehicles'
import { pave } from './pavement'
import { streetProps } from './props'
import { People } from './people'
import { Steam } from './steam'
import { Lettering } from './signs'

const palette = [0xa5bb5e, 0x879839, 0x94b358, 0xc3a340, 0x7d9b55, 0xa6ad5f, 0x819e42]
const signColors = [0xff3923, 0xffbd31, 0x47f8a6]
function signMaterial() {
  const { ctx, texture } = surface(512, 256)
  ctx.fillStyle = '#12181b'
  ctx.fillRect(0, 0, 512, 256)
  ctx.fillStyle = '#eeeae5'
  ctx.fillRect(8, 17, 496, 7)
  ctx.font = 'bold 79px Arial'
  ctx.fillText('Subway', 30, 107)
  ctx.textAlign = 'center'
  ctx.font = 'bold 58px Arial'
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i ? '#fe5c26' : '#dc3b30'
    ctx.beginPath()
    ctx.arc(82 + i * 96, 177, 43, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.fillText(['1', 'B', 'D'][i], 82 + i * 96, 197)
  }
  return new T.MeshBasicMaterial({ map: texture })
}

export class Streets {
  isDetailed: (block: Block) => boolean = (b) =>
    Math.hypot((b.i + 0.5) * A - this.previous.x, (b.j + 0.5) * B - this.previous.z) < 130
  private coords = new Map<number, Block>()
  private fleet: Fleet
  private traffic: Traffic
  private props: ReturnType<typeof streetProps>
  private people: People
  private steam: Steam
  private lamps: Batch
  private lit: Batch
  private asphalt: ReturnType<typeof pave>
  private signals: Batch
  private stationSigns: Batch
  private lettering: Lettering
  private clock = { value: 0 }
  private previous = new T.Vector3(Infinity, Infinity, Infinity)
  private near: Block[] = []
  private crossings: Block[] = []
  private bulb = new T.MeshBasicMaterial({ color: 0xffe0ad })
  private illumination = new T.MeshBasicMaterial({
    color: 0xffbb6a,
    map: shadowMap(true),
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  constructor(scene: T.Scene, blocks: Block[]) {
    for (const b of blocks) this.coords.set(key(b.i, b.j), b)
    this.asphalt = pave(scene, blocks)
    this.traffic = new Traffic(blocks)
    this.fleet = new Fleet(scene)
    this.people = new People(scene)
    this.steam = new Steam(scene)
    this.lettering = new Lettering(scene)
    this.props = streetProps(scene, this.clock)
    this.lamps = new Batch(scene, 'bulbs', new T.BoxGeometry(0.742, 0.068, 0.302), 480, this.bulb, false, false)
    this.lit = new Batch(
      scene,
      'lamp pools',
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      480,
      this.illumination,
      false,
      false,
    )
    this.signals = new Batch(
      scene,
      'signals',
      new T.CircleGeometry(0.125, 9),
      280,
      new T.MeshBasicMaterial(),
      false,
      false,
    )
    this.stationSigns = new Batch(
      scene,
      'station signs',
      new T.PlaneGeometry(1.783, 0.866),
      34,
      signMaterial(),
      false,
    )
  }
  get audioSources() {
    return this.traffic.audioSources
  }
  get contacts() {
    return this.fleet.contacts
  }
  private repopulate(eye: T.Vector3) {
    const ii = Math.round(eye.x / A),
      jj = Math.round(eye.z / B)
    const { props, near, crossings } = this
    this.previous.copy(eye)
    near.length = 0
    crossings.length = 0
    const batches = [...Object.values(props), this.lamps, this.lit, this.stationSigns]
    for (const b of batches) b.begin()
    this.people.begin(eye)
    this.steam.begin()
    this.lettering.invalidate()
    for (let i = ii - 4; i <= ii + 4; i++)
      for (let j = jj - 7; j <= jj + 7; j++) {
        const block = this.coords.get(key(i, j))
        if (!block) continue
        const x = i * A,
          z = j * B
        const distance = Math.hypot(x - eye.x, z - eye.z)
        if (distance > 500) continue
        near.push(block)
        const hasAvenue = avenue(i, j),
          hasStreet = transverse(i, j)
        if (!hasAvenue && !hasStreet) continue
        const r = random(key(i, j) + 97)
        const tree = (tx: number, tz: number) => {
          const scale = 0.74 + r() * 0.37
          const angle = r() * 6.283
          props.trunk.at(tx, 0.126, tz, angle, scale)
          props.foliage.at(tx, 0.126, tz, angle, scale, scale, scale, palette[Math.floor(r() * palette.length)])
        }
        const lamp = (lx: number, lz: number, a: number) => {
          props.streetLamp.at(lx, 0.126, lz, a)
          const xc = lx - 2.346 * Math.cos(a),
            zc = lz + 2.346 * Math.sin(a)
          this.lamps.at(xc, 8.113, zc, a)
          this.lit.at(xc, 0.071, zc, a, 13, 1, 15)
        }
        if (distance < 382) {
          for (const s of [-1, 1]) {
            const xl = x + 12.92 * s
            if (hasAvenue) for (const offset of [24, 46, 65]) tree(xl, z + offset)
            if (hasStreet && (r() > 0.53 || block.park)) for (let u = 0; u < 4; u++) tree(x + 40 + u * 29, z + s * 8)
            if (distance < 292) {
              if (hasAvenue) {
                lamp(xl, z + 35, s === 1 ? 0 : Math.PI)
                lamp(xl, z + 56, s === 1 ? 0 : Math.PI)
              }
              if (hasStreet) for (let u = 0; u < 3; u++) lamp(x + 28 + u * 47, z + 7.61 * s, (-s * Math.PI) / 2)
            }
            if (distance < 226) {
              if (hasAvenue) {
                props.hydrant.at(xl, 0.126, z + 18, Math.PI * 0.5)
                props.waste.at(xl, 0.126, z + 72, s === 1 ? 0 : Math.PI)
              }
              if (hasStreet) {
                props.bench.at(x + 35, 0.126, z + 7.63 * s, s === 1 ? 0 : Math.PI)
                if (block.park || r() > 0.49) props.bench.at(x + 88, 0.126, z + 7.65 * s, s === 1 ? 0 : Math.PI)
                if (r() > 0.76) props.cones.at(x + 108, 0.126, z + 7.38 * s)
              }
            }
          }
        }
        if (distance > 247) continue
        this.people.block(block)
        this.steam.block(block)
        if (hasAvenue && r() > 0.48) {
          const u = r() > 0.5 ? 38 : 68
          props.cart.at(x + 13.03, 0.126, z + u, Math.PI / 2)
          this.people.vendor(x + 13.84, z + u)
        }
        if (hasAvenue && (i + j * 2 + 901) % 3 === 0) {
          const x0 = x - 13.21,
            z0 = z + 30
          props.subway.at(x0, 0.126, z0)
          this.stationSigns.at(x0, 1.615, z0 - 1.878)
        }
        if (!junction(i, j)) continue
        crossings.push(block)
        for (let k = 0; k < 4; k++) {
          const angle = (k * Math.PI) / 2
          props.signal.at(
            x + Math.cos(angle) * 12.61 - Math.sin(angle) * 12.61,
            0.126,
            z - Math.cos(angle) * 7.57 - Math.sin(angle) * 7.57,
            angle,
          )
        }
      }
    this.fleet.park(near)
    for (const b of batches) b.end()
  }
  update(dt: number, time: number, eye: T.Vector3, night: number, rain = false) {
    this.clock.value = time
    this.asphalt.dusk.value = night
    this.asphalt.rainLevel.value = rain ? 1 : 0
    if ((this.previous.x - eye.x) ** 2 + (this.previous.z - eye.z) ** 2 > 26 ** 2) this.repopulate(eye)
    this.traffic.update(dt, time, eye)
    this.fleet.update(this.traffic.vehicles, eye, time, night)
    this.people.update(time, eye)
    this.steam.update(time, eye)
    this.lettering.update(this.crossings, this.isDetailed, night)
    this.illumination.opacity = night * 0.24
    this.lamps.mesh.visible = this.lit.mesh.visible = night > 0.12
    this.bulb.color.setHex(0xffe0ad).multiplyScalar(1 + night * 4)
    this.signals.begin()
    ;(this.signals.mesh.material as T.MeshBasicMaterial).color.setScalar(1.7 + night * 3)
    for (const { i, j } of this.crossings) {
      const p = phase(i, j, time)
      for (let k = 0; k < 4; k++) {
        const angle = (k * Math.PI) / 2,
          sign = light(p, k % 2 === 0)
        this.signals.at(
          i * A + Math.cos(angle) * 8.23 - Math.sin(angle) * 12.31,
          5.827 - sign * 0.37,
          j * B - Math.cos(angle) * 7.27 - Math.sin(angle) * 3.19,
          angle,
          1,
          1,
          1,
          signColors[sign],
        )
      }
    }
    this.signals.end()
  }
}
