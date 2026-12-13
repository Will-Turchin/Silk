import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  Scene,
  ShaderMaterial,
  Vector3,
} from 'three'

export interface Strand {
  points: Vector3[]
  tension: number
  slack: number
}

const segments = 80
const capacity = 16 * segments + 1

function filament() {
  const material = new ShaderMaterial({
    uniforms: { opacity: { value: 1 } },
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    vertexShader: `
      attribute vec3 tangent;
      varying vec2 spool;
      varying float sheen;
      void main() {
        vec3 sight = cameraPosition-position;
        float distanceToEye = length(sight);
        vec3 side = normalize(cross(sight,tangent)+vec3(1e-6));
        float width = .0038 + distanceToEye * .00216;
        gl_Position = projectionMatrix*viewMatrix*vec4(position + uv.x*width*side,1.);
        spool = uv;
        sheen = dot(normalize(cross(tangent,side)),vec3(.48,.38,-.79));
      }
    `,
    fragmentShader: `
      varying vec2 spool;
      varying float sheen;
      uniform float opacity;
      void main() {
        float x = spool.x;
        float scale = smoothstep(.0,.012,fwidth(spool.y));
        float fiber = sin(205.*spool.y+5.*x)*sin(341.*spool.y-12.*x);
        float light = .65 + .18*sheen + .22*(1.-x*x) + (1.-scale)*fiber*.45;
        vec3 silver = mix(vec3(.67,.81,1.),vec3(1.,.93,.76), .5+.5*sheen);
        float specular = pow(max(0.,1.-abs(x+.28)),6.);
        vec3 strand = mix(silver*light+specular,vec3(.08,.12,.16),smoothstep(.48,.86,abs(x)));
        gl_FragColor = vec4(strand,(1.-smoothstep(.69,1.,abs(x)))*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  material.forceSinglePass = true
  return material
}

// Each constraint span is sampled more densely at its leading end. Screen-
// facing extrusion preserves the strand at subpixel widths and high speed.
export class SilkLine {
  private vertices = new BufferAttribute(new Float32Array(capacity * 6), 3).setUsage(DynamicDrawUsage)
  private tangents = new BufferAttribute(new Float32Array(capacity * 6), 3).setUsage(DynamicDrawUsage)
  private uv = new BufferAttribute(new Float32Array(capacity * 4), 2).setUsage(DynamicDrawUsage)
  private geometry = new BufferGeometry()
  readonly mesh = new Mesh(this.geometry, filament())
  private a = new Vector3()
  private origin = new Vector3()
  private end = new Vector3()
  private direction = new Vector3()
  private previous = new Vector3()
  private current = new Vector3()
  private tangent = new Vector3()
  private age = 0
  private release = 0
  private wasHeld = false
  private bends = Array.from({ length: 16 }, () => new Vector3())
  private spans = 0

  constructor(scene: Scene) {
    const indices: number[] = []
    for (let i = 0; i < capacity * 2 - 2; i += 2) indices.push(i, i + 1, i + 2, i + 1, i + 2, i + 3)
    this.geometry.setIndex(indices)
    this.geometry.setAttribute('position', this.vertices)
    this.geometry.setAttribute('tangent', this.tangents)
    this.geometry.setAttribute('uv', this.uv)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    scene.add(this.mesh)
  }

  update(dt: number, time: number, socket: Vector3, web: Strand | null) {
    if (web && !web.points.length) web = null
    if (web) {
      this.spans = Math.min(this.bends.length, web.points.length)
      for (let i = 0; i < this.spans; i++) this.bends[i].copy(web.points[i])
      this.age = this.wasHeld ? this.age + dt : 0
      this.release = 0
      this.origin.copy(socket)
    } else {
      this.release += dt / 0.16
      if (!this.spans || this.release >= 1) {
        this.wasHeld = false
        this.mesh.visible = false
        return
      }
    }
    this.wasHeld = !!web
    this.mesh.visible = true
    this.mesh.material.uniforms.opacity.value = 1 - this.release * this.release
    const tension = Math.min(1, web?.tension || 0)
    const travel = web ? Math.min(1, 0.15 + this.age / 0.052) : 1
    this.a.copy(this.origin)
    let index = 0,
      length = 0
    for (let i = 0; i < this.spans; i++) {
      this.end.copy(this.bends[i])
      const spanLength = this.end.distanceTo(this.a)
      this.direction.subVectors(this.end, this.a).normalize()
      // Shorten the visible strand from the hand on release. Extra length
      // yields a parabolic sag derived from the first-order arc-length term.
      const slack = Math.min(spanLength * 0.25, Math.max(0, web?.slack || 0) / this.spans)
      const drop = Math.sqrt(0.375 * spanLength * slack)
      const start = i === 0 ? this.release * this.release : 0
      const extent = i === 0 ? travel : 1
      const wind = (1 - tension) * Math.min(0.6, spanLength * 0.004) + drop * 0.17
      for (let k = i ? 1 : 0; k <= segments; k++) {
        const u = k / segments
        const t = start + (extent - start) * u * u
        const sag = t * (1 - t) * 4
        const vibration = (0.006 + 0.007 * tension) * Math.sin(t * 52 - time * 39)
        const ripple =
          wind * Math.cos(t * 6 - time * 3) + vibration + this.release * 0.44 * Math.sin(50 * t - time * 16)
        this.current.lerpVectors(this.a, this.end, t)
        this.current.x += sag * ripple
        this.current.y += sag * (vibration - drop + this.release * Math.sin(t * 43) * 0.36)
        this.current.z += sag * (ripple * 0.55 + wind * 0.5)
        if (index) {
          this.tangent.subVectors(this.current, this.previous)
          length += this.tangent.length()
          this.tangent.normalize()
        } else this.tangent.copy(this.direction)
        const x = this.current.x,
          y = this.current.y,
          z = this.current.z
        this.previous.copy(this.current)
        for (let j = 0; j < 2; j++) {
          this.vertices.setXYZ(index + j, x, y, z)
          this.tangents.setXYZ(index + j, this.tangent.x, this.tangent.y, this.tangent.z)
          this.uv.setXY(index + j, j * 2 - 1, length)
        }
        index += 2
      }
      if (travel < 1) break
      this.a.copy(this.end)
    }
    this.geometry.setDrawRange(0, (index - 2) * 3)
    for (const attr of [this.vertices, this.tangents, this.uv]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, index * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}
