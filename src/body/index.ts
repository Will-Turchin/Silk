import {
  Bone,
  CapsuleGeometry,
  Group,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
} from 'three'
import { makeArm, upper, lower } from './glove'
import { makeLeg, makeTorso, thigh, shin } from './leg'
import { suitMaterial } from './pattern'
import { SilkLine, type Strand } from './line'
import type { World } from '../physics'

const { clamp, damp, lerp } = MathUtils
const f = new Vector3(),
  r = new Vector3(),
  u = new Vector3(),
  basis = new Matrix4()
function aim(q: Quaternion, dir: Vector3, up: Vector3) {
  f.copy(dir).normalize()
  r.crossVectors(up, f).normalize()
  u.crossVectors(f, r)
  q.setFromRotationMatrix(basis.makeBasis(r, u, f))
}

const line = new Vector3(),
  axis = new Vector3(),
  bend = new Vector3(),
  end = new Vector3()
const q1 = new Quaternion(),
  q2 = new Quaternion(),
  q3 = new Quaternion()
// Closed form two-link IK. The effector roll is independent of the pole, so a
// full forearm turn doesn't flip the elbow or reverse a knee.
function solve(
  joints: Bone[],
  l1: number,
  l2: number,
  start: Vector3,
  goal: Vector3,
  pole: Vector3,
  dorsal: Vector3,
  tip: Vector3,
  tipUp: Vector3,
) {
  const [root, mid, joint] = joints
  root.position.copy(start)
  line.subVectors(goal, start)
  const d = clamp(line.length(), Math.abs(l1 - l2) + 0.0001, l1 + l2 - 0.0001)
  line.normalize()
  axis.copy(pole).addScaledVector(line, -pole.dot(line)).normalize()
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  bend
    .copy(line)
    .multiplyScalar(a)
    .addScaledVector(axis, Math.sqrt(Math.max(0, l1 * l1 - a * a)))
  end.copy(line).multiplyScalar(d).sub(bend)
  aim(q1, bend, dorsal)
  aim(q2, end, dorsal)
  aim(q3, tip, tipUp)
  root.quaternion.copy(q1)
  mid.quaternion.copy(q1).invert().multiply(q2)
  joint.quaternion.copy(q2).invert().multiply(q3)
}

class Limb {
  readonly arm = makeArm()
  readonly leg = makeLeg()
  readonly cord: SilkLine
  private target = new Vector3()
  private start = new Vector3()
  private pole = new Vector3()
  private direction = new Vector3()
  private up = new Vector3()
  private tipUp = new Vector3()
  private cableDir = new Vector3()
  private socket = new Vector3()
  private tip = new Vector3()
  private eye = new Vector3()
  private inverse = new Quaternion()
  private clearance = new Vector3()
  private reach = 0
  private load = 0
  private elapsed = 0

  constructor(
    readonly side: number,
    scene: Scene,
    arms: Group,
    legs: Group,
    material: MeshStandardMaterial,
    private world?: World,
  ) {
    const sleeve = this.arm.p.mesh(material)
    const trouser = this.leg.mesh(material)
    sleeve.scale.x = trouser.scale.x = side
    arms.add(sleeve)
    legs.add(trouser)
    this.cord = new SilkLine(scene)
  }

  hands(
    camera: PerspectiveCamera,
    dt: number,
    time: number,
    web: Strand | null,
    step: number,
    air: number,
    dive: number,
    rush: number,
    lift: number,
    sway: number,
    fall: number,
  ) {
    const s = this.side
    if (web?.points.length) {
      this.cableDir.copy(web.points[0])
      camera.worldToLocal(this.cableDir)
      this.cableDir.x *= s
      this.cableDir.normalize()
      this.elapsed += dt
    } else this.elapsed = 0
    this.reach = damp(this.reach, this.elapsed ? 1 : 0, this.elapsed ? 24 : 10, dt)
    this.load = damp(this.load, clamp(web?.tension || 0, 0, 1), 17, dt)
    const t = this.reach,
      load = this.load
    const pulse = this.elapsed ? Math.exp(-((this.elapsed - 0.095) ** 2) / 0.003) : 0
    const spread = clamp(0.47 * air + 0.4 * dive + 0.3 * fall + 0.16 * rush, 0, 1)
    const bob = 0.005 * Math.sin(time * 2.2 + s * 0.45) + 0.004 * Math.sin(time * 3.7 + s * 0.8)
    const speedFov = Math.tan((camera.fov * Math.PI) / 360) / 0.7
    const compact = clamp(camera.aspect / 1.65, 0.57, 1.02)
    const x = this.cableDir.x,
      y = this.cableDir.y,
      z = this.cableDir.z
    const jitter = 0.0019 * load * Math.sin(time * 42 + s)
    this.start.set(0.202, -0.19, 0.052)
    this.target.set(
      lerp((0.34 + 0.054 * spread + 0.014 * step) * compact, 0.245 * compact + 0.22 * x, t) + sway * s + jitter,
      lerp((-0.225 + 0.023 * spread + 0.013 * step + 0.008 * s) * speedFov, -0.16 + 0.27 * y + 0.041 * pulse, t) +
        bob +
        lift,
      lerp(-0.35 - 0.092 * spread - 0.045 * step - 0.011 * s, -0.426 + 0.081 * z - 0.045 * pulse - 0.025 * load, t),
    )
    // Pull the upper arm away from the torso while following the contact.
    this.pole.set(0.77 - 0.3 * t, -0.91, 0.29)
    this.up.set(-0.35 - 0.12 * spread, 1, 0.19)
    this.direction.set(
      lerp(-0.46 + 0.14 * spread, x * 0.51 - 0.26, t),
      lerp(0.31 + 0.02 * step - 0.17 * dive, 0.07 + 0.32 * y - 0.12 * load, t),
      -1,
    )
    this.tipUp.set(lerp(-0.51 - 0.43 * spread, -0.57 - 0.11 * load, t), 1, 0.18)
    // Retract from nearby architecture by the projected hand penetration,
    // then ease back to full reach as the wall passes the shoulder.
    if (this.world) {
      this.tip.copy(this.direction).normalize().multiplyScalar(0.22).add(this.target)
      this.tip.x *= s
      camera.getWorldPosition(this.eye)
      camera.localToWorld(this.tip)
      const hit = this.world.raycast(this.eye, this.tip)
      if (hit) {
        const depth = this.tip.sub(hit.point).dot(hit.normal)
        camera.getWorldQuaternion(this.inverse).invert()
        this.clearance
          .copy(hit.normal)
          .applyQuaternion(this.inverse)
          .multiplyScalar(0.02 - depth)
        this.clearance.x *= s
      } else this.clearance.multiplyScalar(Math.exp(-19 * dt))
      this.target.add(this.clearance)
    }
    solve(this.arm.p.bones, upper, lower, this.start, this.target, this.pole, this.up, this.direction, this.tipUp)

    const grip = clamp(t * (0.39 + 0.36 * load - 0.32 * pulse), 0, 1)
    for (let i = 0; i < 4; i++) {
      const [a, b, c] = this.arm.digits[i]
      const wave = Math.sin(time * 2 + i * 0.68 + s) * 0.018
      const curl = lerp((0.35 + i * 0.069) * (1 - 0.82 * spread), grip * (0.71 + 0.12 * i), t) + wave
      const gap = (0.42 + spread * 0.7 + pulse * 0.52) * (1 - 0.58 * grip)
      a.rotation.set(curl * 0.9 - 0.11, (0.146 - i * 0.102) * gap, -0.06 + i * 0.035, 'YXZ')
      b.rotation.x = 0.045 + 1.38 * curl
      c.rotation.x = 0.053 + 0.82 * curl
    }
    const [base, mid, distal] = this.arm.digits[4]
    base.rotation.set(0.42 + 0.38 * grip, 0.71 + 0.38 * spread - 0.31 * grip, -1.03, 'YXZ')
    mid.rotation.set(0.33 + 0.28 * grip, -0.27 - 0.22 * grip, 0.05)
    distal.rotation.set(0.23 + 0.29 * grip, -0.16 - 0.09 * grip, 0)
    if (web) {
      this.socket.set(0, 0.042, 0.06)
      this.arm.p.bones[2].localToWorld(this.socket)
    }
    this.cord.update(dt, time, this.socket, web)
  }

  feet(step: number, raised: number, air: number, dive: number, load: number) {
    const stride = step * 0.19
    const side = this.side
    this.start.set(0.106, -0.78, 0.112)
    const tuck = clamp(air * (0.35 + 0.11 * side + 0.31 * load), 0, 1)
    this.target.set(
      0.117 + 0.082 * tuck,
      -1.61 + raised * 0.085 + tuck * 0.19 + dive * 0.17,
      0.033 - stride + 0.08 * step * air - tuck * 0.18 + dive * 0.56,
    )
    this.pole.set(0.17, 0, -1)
    this.up.set(0, 0, -1)
    this.direction.set(-0.04, -1, 0.28 * tuck + 0.47 * dive)
    this.tipUp.set(0.085, 0, -1)
    solve(this.leg.bones, thigh, shin, this.start, this.target, this.pole, this.up, this.direction, this.tipUp)
  }
}

export class Body {
  private arms = new Group()
  private legs = new Group()
  private pair: Limb[]
  private running = true
  private air = 0
  private dive = 0
  private stepTime = 0
  private walking = 0
  private lift = 0
  private sway = 0
  private lastVelocity = new Vector3()
  private change = new Vector3()
  private orientation = new Quaternion()
  private heading = new Vector3()

  constructor(
    scene: Scene,
    private camera: PerspectiveCamera,
    world?: World,
  ) {
    scene.add(this.legs)
    camera.add(this.arms)
    const suit = suitMaterial()
    this.pair = [-1, 1].map((side) => new Limb(side, scene, this.arms, this.legs, suit, world))
    const torso = makeTorso().mesh(suit)
    torso.rotation.set(Math.PI / 2, 0, Math.PI)
    torso.position.set(0, 0, 0.145)
    const head = new Mesh(
      new CapsuleGeometry(0.105, 0.09, 6, 12),
      new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    )
    head.position.set(0, -0.015, 0.085)
    head.castShadow = true
    this.legs.add(torso, head)
  }

  set visible(v: boolean) {
    this.running = this.arms.visible = this.legs.visible = v
    if (!v) for (const side of this.pair) side.cord.mesh.visible = false
  }
  get visible() {
    return this.running
  }

  prepare() {
    this.visible = true
    for (const side of this.pair) side.cord.mesh.visible = true
  }

  update(dt: number, velocity: Vector3, grounded: boolean, dive: boolean, webs: (Strand | null)[], time: number) {
    if (!this.running) return
    const camera = this.camera
    camera.getWorldPosition(this.legs.position)
    camera.getWorldDirection(this.heading)
    this.legs.rotation.y = Math.atan2(-this.heading.x, -this.heading.z)
    this.air = damp(this.air, grounded ? 0 : 1, 9, dt)
    this.dive = damp(this.dive, dive && !grounded ? 1 : 0, 8, dt)
    // The head tips forward over the chest. In a dive the body trails behind.
    this.legs.translateZ((0.21 + 0.1 * this.air + 0.79 * this.dive) * Math.max(0, -this.heading.y))
    const speed = velocity.length()
    const rush = clamp(speed / 58, 0, 1)
    const fall = clamp(-velocity.y / 34, 0, 1)
    this.walking = damp(this.walking, grounded ? Math.min(1, speed / 3.8) : 0, 11, dt)
    this.stepTime += dt * (5 + Math.min(7, speed) * 1.2)
    const step = Math.sin(this.stepTime) * this.walking
    camera.getWorldQuaternion(this.orientation)
    this.change.subVectors(velocity, this.lastVelocity).applyQuaternion(this.orientation.invert())
    this.lastVelocity.copy(velocity)
    this.lift = damp(this.lift, clamp((-0.0018 * this.change.y) / Math.max(dt, 0.006), -0.035, 0.035), 9, dt)
    this.sway = damp(this.sway, clamp((-0.002 * this.change.x) / Math.max(dt, 0.006), -0.041, 0.041), 10, dt)
    const load = Math.max(webs[0]?.tension || 0, webs[1]?.tension || 0)
    for (let i = 0; i < 2; i++) {
      const limb = this.pair[i]
      limb.hands(camera, dt, time, webs[i], step * limb.side, this.air, this.dive, rush, this.lift, this.sway, fall)
      const raised = Math.max(0, -limb.side * Math.cos(this.stepTime)) * this.walking
      limb.feet(-step * limb.side, raised, this.air, this.dive, load)
    }
  }
}
