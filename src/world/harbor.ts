import * as T from 'three'
import { haze, type Lighting } from '../render/light'
import type { Solid } from '../physics'
import { AX, AZ, type Block, type Mass, Style, random, solid } from './plan'
import { Batch } from './batch'
import { facade, shell } from './facade'
import { Shape, Batch as Instances, paintMaterial } from '../street/model'

type Coast = { west: number; east: number; jersey: number; queens: number }
const rowAt = (z: number) => Math.floor((z + 7) / AZ)
const eastBank = (j: number) => 2230 - Math.round(T.MathUtils.smoothstep(j, 16, 40) * 12) * 68
const westBank = -2470
const tide = -1.6

// Bake height and reflected diffuse tint into one low-resolution map. Exclude
// elevated spans so they don't reflect as solid walls down to the waterline.
function heightMap(boxes: Solid[]) {
  const w = 1024,
    h = 1536
  const data = new Uint8Array(w * h * 4)
  const colors: Record<string, number[]> = {
    glass: [84, 122, 146],
    brick: [120, 73, 59],
    stone: [160, 141, 119],
    metal: [105, 104, 105],
  }
  for (const box of boxes) {
    const { min: a, max: b, material } = box
    if (b.y < 5 || (a.y > 1 && b.x - a.x > 100)) continue
    const x0 = Math.max(0, Math.round(w / 2 + a.x / 8)),
      x1 = Math.min(w, Math.round(w / 2 + b.x / 8))
    const z0 = Math.max(0, Math.round(h / 2 + a.z / 8)),
      z1 = Math.min(h, Math.round(h / 2 + b.z / 8))
    const c = colors[material] ?? colors.stone
    for (let x = x0; x < x1; x++)
      for (let z = z0; z < z1; z++) {
        const i = 4 * (x + z * w)
        if (data[i + 3] * 2 >= b.y) continue
        data[i] = c[0]
        data[i + 1] = c[1]
        data[i + 2] = c[2]
        data[i + 3] = Math.min(255, Math.round(b.y / 2))
      }
  }
  const map = new T.DataTexture(data, w, h)
  map.needsUpdate = true
  return map
}

// Derivatives of a wrapped height field, mipmapped to keep distant highlights stable.
function ripples() {
  const r = random(9004),
    n = 256
  const noise = Float32Array.from({ length: n * n }, () => r())
  const get = (x: number, y: number) => noise[(x & 255) + (y & 255) * n]
  const data = new Uint8Array(n * n * 4)
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      const i = (x + y * n) * 4
      let sx = 0,
        sy = 0
      for (let k = -1; k <= 1; k++) {
        sx += get(x + 1, y + k) - get(x - 1, y + k)
        sy += get(x + k, y + 1) - get(x + k, y - 1)
      }
      data[i] = Math.min(255, Math.max(0, 127 + sx * 67))
      data[i + 1] = Math.min(255, Math.max(0, 127 + sy * 67))
      data[i + 2] = 255 * get(x, y)
      data[i + 3] = 255
    }
  const map = new T.DataTexture(data, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

function river(light: Lighting, solids: Solid[], decks: T.Vector3[]) {
  const material = new T.ShaderMaterial({
    uniforms: {
      ...light.uniforms,
      decks: { value: decks },
      heightTint: { value: heightMap(solids) },
      normalField: { value: ripples() },
      mist: { value: light.fog.color },
      reach: { value: light.fog.far },
    },
    vertexShader: `
    varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader:
      haze +
      `
    varying vec3 world;
    uniform sampler2D normalField, heightTint;
    uniform vec3 decks[3];
    uniform vec3 mist;
    uniform float reach;
    vec2 sampleSlope(vec2 p){return texture2D(normalField,p).rg-.5;}
    vec4 height(vec3 p){return texture2D(heightTint,p.xz/vec2(8192.,12288.)+.5);}
    void main(){
      vec3 eye=cameraPosition-world;
      float d=length(eye);
      eye/=d;
      vec2 uv=world.xz;
      vec2 flow=vec2(.73,.36)*clockTime;
      mat2 rot=mat2(.91,-.414,.414,.91);
      vec2 chop=sampleSlope((rot*uv+flow*.86)/vec2(290.,160.))*.095;
      chop+=sampleSlope((uv-flow*.5)/vec2(112.,53.))*.138;
      chop+=sampleSlope((rot*uv.yx+flow*.33)/vec2(64.,39.))*.081;
      chop+=sampleSlope((uv+flow*.22)/vec2(17.,12.))*.07;
      vec3 n=normalize(vec3(chop.x,1.,chop.y));
      vec3 ray=reflect(-eye,n);
      ray.y=max(.009,ray.y);
      ray=normalize(ray);
      vec3 sky=min(skyline(ray),vec3(3.5,2.7,1.9));
      float brdf=.045+.82*pow(1.-max(dot(eye,n),0.),3.45);
      vec3 base=vec3(.024,.091,.113)*(1.-.93*night);
      float lit=1.,seen=0.;
      float len=6.+chop.x*10.;
      for(int k=0;k<17;k++){
        len=len*1.33+2.;
        vec3 point=world+ray*len;
        vec4 hit=height(point);
        if(hit.a>0. && hit.a*510.>point.y && seen==0.){
          float room=step(.78,fract(sin(dot(floor(vec2(point.x+point.z,point.y)/3.5),vec2(.41,.66)))*492.4));
          vec3 glass=hit.rgb*vec3(.16,.19,.20)*(1.-night*.91);
          vec3 windows=room*vec3(.71,.43,.21)*night;
          float haze=.22+.58*smoothstep(63.,570.,len);
          sky=mix(glass+windows,sky,haze);
          seen=1.;
        }
        if(k<12 && height(world+sunDir*len).a*510.>sunDir.y*len)lit=.08;
      }
      // A height field can't represent the gap below a bridge. Trace
      // through each suspended deck separately for its shade and reflection.
      vec2 reflected=world.xz+ray.xz*(27.6/ray.y);
      vec2 projected=world.xz+sunDir.xz*(27.6/sunDir.y);
      for(int j=0;j<3;j++){
        vec3 deck=decks[j];
        vec2 d=abs(reflected-deck.xz);
        if(d.x<deck.y && d.y<11.){
          float bulb=step(.91,fract(reflected.x/8.))*night*.4;
          sky=vec3(.06,.07,.075)*(1.-night*.9)+bulb*vec3(1.,.64,.33);
          seen=1.;
        }
        if(abs(projected.x-deck.x)<deck.y)lit*=mix(.07,1.,smoothstep(8.,11.,abs(projected.y-deck.z)));
      }
      float sun=max(0.,dot(ray,sunDir));
      float daylight=(1.-night)*step(period,3.5);
      vec3 streak=(pow(sun,96.)*.35+pow(sun,2300.)*12.)*vec3(1.,.63,.28)*daylight*lit*(1.-.88*seen);
      vec3 color=mix(base*(.58+.42*lit),sky*(.61+.18*lit),brdf)+streak;
      gl_FragColor=vec4(mix(color,mist,smoothstep(.26,1.,d/reach)),1.);
    }`,
  })
  const water = new T.Mesh(new T.PlaneGeometry(19000, 19000).rotateX(-Math.PI / 2), material)
  water.name = 'Tidal water'
  water.position.y = tide
  water.renderOrder = 300
  water.onBeforeRender = () => {
    material.uniforms.reach.value = light.fog.far
  }
  return water
}

function bridge(solids: Solid[], from: number, to: number, z: number, kind: number, bulbs: T.MeshBasicMaterial) {
  const group = new T.Group(),
    b = new Batch(),
    lamps = new Batch()
  const span = to - from,
    mid = (from + to) / 2
  const stone = kind === 2,
    cantilever = kind === 0
  const paint = [0x88735f, 0x496974, 0x7b6c5b][kind]
  const dark = [0x564d44, 0x334450, 0x595857][kind]
  const tower = stone ? 94 : cantilever ? 110 : 128
  const deck = 27,
    edge = 8.8,
    half = Math.min(263, span * 0.29)
  const cable = 0x524c45
  const put = (x: number, y: number, zz: number, w: number, h: number, d: number, color: number, type = 'metal') => {
    b.put(x, y + h / 2, zz, w, h, d, color)
    solid(solids, x, y, zz, w, h, d, type)
  }
  const mark = (x: number, y: number, zz: number, w: number, d: number, c: number) => b.put(x, y, zz, w, 0.035, d, c)
  const run = 168,
    ramp = 132
  const len = span - 2 * ramp
  put(mid, deck - 1.8, z, len, 1.8, 18, 0x484749, 'stone')
  // A shallow stair-stepped collider follows the surface of each approach.
  for (const s of [-1, 1]) {
    const x0 = mid + s * (span / 2 - ramp)
    for (let j = 0; j < 108; j++) {
      const h = deck - (j + 1) / 4
      put(x0 + (s * (j + 0.5) * run) / 108, h - 1.8, z, run / 108, 1.8, 18, 0x484749, 'stone')
      if (j % 18 === 4) put(x0 + (s * j * run) / 108, tide, z, 4, h - tide - 1.95, 13, 0x928675, 'stone')
    }
  }
  mark(mid, deck + 0.018, z, len, 0.17, 0xe7ac54)
  for (let i = -Math.floor(len / 18); i <= Math.floor(len / 18); i++) {
    for (const s of [-1, 1]) mark(mid + i * 9, deck + 0.018, z + s * 3.35, 4, 0.16, 0xe4ddc8)
  }
  for (const s of [-1, 1]) {
    const x = mid + s * half
    const trim = stone ? 0xae9a80 : dark
    // The waterline footing, stepped abutments and arch piers are real targets.
    put(x, tide - 0.1, z, 24, 6, 44, 0x686259, 'stone')
    put(x, 4, z, 20, 3, 39, 0x968572, 'stone')
    for (const sign of [-1, 1]) {
      const zz = z + sign * 13.2
      put(x, 7, zz, 14, tower - 7, 6.8, paint, stone ? 'stone' : 'metal')
      for (let y = 10; y < tower - 6; y += 7) {
        b.put(x, y, zz, 14.65, stone ? 0.38 : 0.72, 7.1, trim)
        if (stone) for (let k = -2; k <= 2; k++) b.put(x + k * 2.5, y + 2, zz, 2.38, 3.85, 6.92, 0x82705d)
      }
      for (const e of [-1, 1]) b.put(x + e * 6.9, (tower + 7) / 2, zz, 0.74, tower - 7, 7.45, trim)
      put(x, tower, zz, 15.1, 2, 7.6, trim)
      lamps.put(x, tower + 2.42, zz, 0.8, 0.85, 0.8, 0xe9593f, 1)
    }
    put(x, deck - 7, z, 15, 5.1, 29, dark)
    put(x, tower - 10, z, 14, 9, 27, paint, stone ? 'stone' : 'metal')
    if (stone) {
      put(x, deck, z, 14, tower - deck - 8, 2.25, paint, 'stone')
      for (const sign of [-1, 1])
        for (let i = 0; i < 8; i++) {
          const zz = z + sign * (1.2 + i * 1.08)
          const rise = (8.55 * Math.abs(i - 3.5)) / 3.5
          put(x, tower - 10.1 - rise, zz, 14.3, rise + 0.32, 1.12, 0xa59279, 'stone')
        }
      for (let k = 0; k < 5; k++) b.put(x, tower - 1 + k * 0.75, z, 14 + 0.3 * k, 0.72, 31 + 0.6 * k, trim)
    } else {
      for (let i = 0; i < 3; i++) {
        const y = tower - 30 - i * 17
        b.rod(x, y, z - 10, x, y + 16, z + 10, 1.2, dark)
        b.rod(x, y, z + 10, x, y + 16, z - 10, 1.2, dark)
        put(x, y, z, 8, 1.6, 21, paint)
      }
    }
  }
  const total = 96,
    pitch = len / total
  const crown = (x: number) => {
    const dx = Math.abs(mid - x)
    const top = tower + 1
    if (dx < half) return deck + 8 + (top - deck - 8) * Math.pow(dx / half, cantilever ? 1.28 : 2)
    return top - (top - deck - 2) * Math.pow((dx - half) / (len / 2 - half), cantilever ? 0.84 : 1.2)
  }
  for (const s of [-1, 1]) {
    const zz = z + s * edge
    mark(mid, deck + 0.018, z + s * 6.85, len, 0.2, 0xe4ddc8)
    b.put(mid, deck + 0.37, zz - s * 1.15, len, 0.74, 0.28, 0xb4ada4)
    b.put(mid, deck - 4, zz, len, 0.81, 0.55, dark)
    put(mid, deck + 0.92, zz, len, 0.21, 0.26, dark)
    for (let i = 0; i < total; i++) {
      const x = mid - len / 2 + pitch * i
      const y = crown(x),
        next = crown(x + pitch)
      const path = cantilever ? 2 : 0.68
      b.rod(x, y, zz, x + pitch, next, zz, path, paint)
      if (i % 2 === 0) lamps.put(x, y + path * 0.55, zz, 0.36, 0.44, 0.36, 0xffdaa2)
      if (!cantilever) b.rod(x, y - 1.1, zz, x + pitch, next - 1.1, zz, 0.29, cable)
      if (i % 2 === 0) b.rod(x, deck - 3.8, zz, x + pitch, deck - 1, zz, 0.43, paint)
      else b.rod(x, deck - 1, zz, x + pitch, deck - 3.8, zz, 0.43, paint)
      b.put(x, deck + 0.5, zz, 0.16, 1, 0.22, dark)
      if (cantilever && i % 2 === 0) {
        b.rod(x, deck + 1, zz, x + pitch, next, zz, 0.93, dark)
        b.rod(x + pitch, next, zz, x + pitch * 2, deck + 1, zz, 0.93, dark)
      }
      put(x, deck, zz, cantilever ? 0.77 : 0.19, Math.max(0.5, y - deck), cantilever ? 0.86 : 0.19, dark)
      if (stone && i % 3 === 0) {
        const towerX = x > mid ? mid + half : mid - half
        b.rod(x, deck + 1, zz, towerX, tower, z + s * 12, 0.19, cable)
      }
      if (i % 6 === 0) {
        b.put(x, deck + 3.55, zz, 0.19, 7.1, 0.19, paint)
        b.rod(x, deck + 7, zz, x, deck + 8.3, zz - s * 2.1, 0.13, dark)
        lamps.put(x, deck + 8.3, zz - s * 2.1, 0.51, 0.26, 1.16, 0xffdda6)
      }
    }
    for (const sign of [-1, 1]) {
      const x = mid + (sign * len) / 2
      b.rod(x, deck + 0.55, zz, x + sign * run, 0.55, zz, 0.43, dark)
      b.rod(x, deck - 1.5, zz, x + sign * run, -1.5, zz, 1.33, paint)
    }
  }
  b.finish(group)
  const fixtures = new T.Group()
  lamps.finish(fixtures, false)
  for (const mesh of fixtures.children) (mesh as T.InstancedMesh).material = bulbs
  group.add(fixtures)
  group.name = ['East River cantilever', 'East River suspension', 'Harbor stone crossing'][kind]
  return group
}

function boat(cargo: boolean, index: number) {
  const group = new T.Group(),
    b = new Batch()
  const hull = cargo ? 0x65443c : 0xec7625,
    cabin = cargo ? 0xede2c4 : 0xe5e2d7
  const len = cargo ? 50 : 34
  b.put(0, 0.59, 0, 10, 2.4, len, 0x242d33)
  b.put(0, 1.65, 0, 10.38, 1.35, len, hull)
  // The hull points along local +Z.
  for (let k = 1; k <= 10; k++) b.put(0, 1.1, len / 2 + k * 0.53, 10.4 - 0.086 * k * k, 2.35, 0.57, hull)
  for (const sign of [-1, 1]) {
    for (let k = 0; k < 3; k++) b.put(5.22 * sign, 2.5 + k * 0.34, 0, 0.076, 0.075, len, cabin)
    for (let k = -8; k <= 8; k++) b.put(5.22 * sign, 2.73, (k * len) / 17, 0.074, 1, 0.073, cabin)
  }
  if (cargo) {
    const r = random(index + 259)
    for (const x of [-3, 0, 3])
      for (let j = 0; j < 4; j++) {
        const color = [0xa64835, 0x2a4b5c, 0x8d6848, 0xa69978][Math.floor(r() * 4)]
        const h = 2.8 * (1 + Math.floor(r() * 2))
        b.put(x, 2.35 + h / 2, -8 + j * 8, 2.87, h, 7.7, color)
      }
  }
  const center = cargo ? -19 : -1,
    w = cargo ? 7 : 9,
    d = cargo ? 7 : 27
  for (let i = 0; i < 2; i++) {
    const y = 2.35 + i * 2.9
    b.put(0, y + 1.28, center, w, 2.56, d, cabin)
    b.put(0, y + 1.65, center, w + 0.06, 1.04, d + 0.1, 0x19303b)
    b.put(0, y + 2.72, center, w + 0.57, 0.34, d + 0.45, hull)
    for (let j = 0; j <= d / 1.5; j++) b.put(0, y + 1.7, center - d / 2 + j * 1.5, w + 0.13, 1.25, 0.18, cabin)
  }
  b.put(0, 9, center + d * 0.22, 5.6, 1.86, 4.1, cabin)
  b.put(0, 9.34, center + d * 0.22, 5.76, 0.66, 4.3, 0x223643)
  b.put(0, 11.36, center, 0.15, 6, 0.15, 0x40474c)
  b.put(0, 13.2, center, 2.5, 0.12, 0.16, 0xd6cbc5)
  for (const x of [-2, 2]) b.put(x, 9.62, center - d * 0.29, 1.28, 3.25, 1.28, 0x435159)
  b.finish(group, false)
  const wake = new T.Mesh(
    new T.PlaneGeometry(44, 70).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      vertexShader: `
      varying vec2 st;
      void main(){ st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
      fragmentShader: `
      varying vec2 st;
      void main(){
        float x=abs(2.*st.x-1.);
        float trail=abs(x-.18-.8*st.y);
        float foam=fract(sin(dot(floor(st*vec2(131.,218.)),vec2(21.71,13.92)))*1984.2);
        float alpha=(.09*exp(-9.*x)+.25*exp(-29.*trail)+.24*exp(-10.*x))*(1.-st.y)*(.45+foam);
        gl_FragColor=vec4(.72,.86,.92,alpha);
      }
    `,
    }),
  )
  wake.position.set(0, 0.16, -len / 2 - 33)
  group.add(wake)
  return group
}

function crossingCars(scene: T.Scene, light: Lighting) {
  const model = new Shape()
  model.taper(0, 0.64, 0, 1.88, 0.73, 4.65, 1.78, 4.38, -0.05)
  model.taper(0, 1.23, -0.14, 1.76, 0.61, 3.12, 1.45, 1.95, -0.21, 0x354550)
  model.box(0, 1.55, -0.35, 1.47, 0.065, 2.06)
  model.box(0, 0.53, 2.31, 1.69, 0.24, 0.086, 0x182022)
  model.box(0, 0.76, -2.31, 1.68, 0.15, 0.092, 0xac2313)
  for (const s of [-1, 1]) {
    model.box(s * 0.86, 1.25, -0.16, 0.065, 0.61, 0.1, 0x25323a, 0, 0, s * 0.22)
    model.box(s * 0.61, 0.77, 2.24, 0.41, 0.14, 0.094, 0xefeede)
    for (const z of [-1.42, 1.42]) {
      model.cyl(s * 0.853, 0.334, z, 0.334, 0.225, 0x17191d, 0.334, 10, 0, Math.PI / 2)
      model.cyl(s * 0.966, 0.334, z, 0.19, 0.027, 0x92979c, 0.19, 8, 0, Math.PI / 2)
    }
  }
  return new Instances(scene, 'Bridge traffic', model.make(), 420, paintMaterial(light.uniforms.night))
}

const paints = [0x223d51, 0x707981, 0xdadcce, 0x202327, 0xe5ad1a, 0x832d28, 0x1a202c]

// The promenade follows each side of the irregular street grid. Keep the
// expensive furnishings in short stretches that can be culled independently.
function promenade(scene: T.Scene, rows: Map<number, Coast>, solids: Solid[]) {
  const r = random(201178)
  const strips: { x: number; z: number; mesh: T.Group }[] = []
  const base = new Batch()
  for (const [j, row] of rows) {
    const z = (j + 0.5) * AZ - 7
    for (const s of [-1, 1]) {
      const edge = s === 1 ? row.east : row.west,
        bank = s === 1 ? row.queens : row.jersey
      const width = s === 1 ? 26 : 6
      const pier = (j + (s === 1 ? 1 : 0)) % 6 === 0 && ![-12, 30, 41].includes(j)
      const detail = new Batch()
      base.put(edge - (s * width) / 2, -1.1, z, width, 2.25, AZ, 0x8c8377)
      base.put(edge - s * 0.35, 0.18, z, 0.68, 0.36, AZ, 0xa49988)
      base.put(bank + s * 1032, -1.2, z, 2064, 2.41, AZ, 0x615f58)
      if (pier) {
        for (const side of [-1, 1]) base.put(edge - s * 0.35, 1.04, z + side * 25, 0.1, 0.105, 34, 0x445053)
      } else base.put(edge - s * 0.35, 1.04, z, 0.1, 0.105, AZ, 0x445053)
      for (let i = 0; i < 10; i++) {
        const zz = z + ((i - 5) * AZ) / 10
        if (!pier || Math.abs(z - zz) > 7) base.put(edge - s * 0.35, 0.55, zz, 0.11, 1.1, 0.11, 0x445053)
        detail.put(edge - (s * width) / 2, 0.031, zz, width, 0.01, 0.043, 0x514e4a)
      }
      for (let k = 0; k < 3; k++) {
        const x = edge - 3.9 * s,
          zz = z - 19 + 22 * k
        const treeX = edge - s * (width - 2)
        detail.put(treeX, 0.23, zz, 3.55, 0.45, 5.3, 0x96938b)
        detail.put(treeX, 0.49, zz, 3.07, 0.1, 4.85, 0x454a32)
        detail.tree(treeX, 0.5, zz, 5 + r() * 3, r)
        detail.put(x, 2.58, zz + 5, 0.115, 5.15, 0.115, 0x3a4445, 1)
        detail.put(x, 5.18, zz + 5, 0.57, 0.54, 0.57, 0xf6e4c4, 1)
        detail.put(x, 5.53, zz + 5, 0.72, 0.2, 0.72, 0x405052, 2)
        const seat = zz - 3
        for (const leg of [-1, 1]) detail.put(x, 0.25, seat + 0.8 * leg, 0.42, 0.45, 0.12, 0x33373b)
        for (let plank = 0; plank < 4; plank++) {
          detail.put(x + s * (plank - 1.5) * 0.135, 0.52, seat, 0.119, 0.055, 2.2, 0x976d4d)
          detail.put(x - s * 0.27, 0.63 + 0.12 * plank, seat, 0.059, 0.107, 2.2, 0x865d42)
        }
      }
      if (s === 1) {
        detail.put(edge - 13, 0.035, z, 3.4, 0.015, AZ, 0x65655a)
        for (const side of [-1, 1]) detail.put(edge - 13 + side * 1.66, 0.044, z, 0.07, 0.018, AZ, 0xd8ceb0)
        for (let i = -6; i <= 6; i++) detail.put(edge - 13, 0.044, z + i * 6, 0.085, 0.018, 2.4, 0xe8cb8a)
      }
      if (pier) {
        const length = 62 + Math.floor(r() * 37)
        base.put(edge + (s * length) / 2, -0.18, z, length, 0.76, 16, 0x886e54)
        solid(solids, edge + (s * length) / 2, -0.56, z, length, 0.76, 16, 'wood')
        for (let i = 4; i < length; i += 7)
          for (const side of [-1, 1]) {
            const x = edge + s * i,
              zz = z + side * 7.45
            base.put(x, -0.46, zz, 0.61, 2.97, 0.61, 0x57423a, 1)
            detail.put(x, 0.95, zz, 0.69, 0.16, 0.69, 0xd9c9ae, 1)
          }
        for (let i = 0; i < length; i++) detail.put(edge + s * i, 0.205, z, 0.046, 0.026, 16, 0x48392f)
        // Small timber and sheet-metal ferry shelter on each public pier.
        for (const i of [22, 28, 34])
          for (const side of [-1, 1]) {
            const x = edge + s * i
            base.put(x, 2.2, z + side * 4, 0.21, 4, 0.21, 0x414b4b)
            solid(solids, x, 0.2, z + side * 4, 0.21, 4, 0.21, 'metal')
          }
        base.put(edge + s * 28, 4.26, z, 14, 0.27, 9.6, 0x637775)
        solid(solids, edge + s * 28, 4.125, z, 14, 0.27, 9.6, 'metal')
      }
      const mesh = new T.Group()
      detail.finish(mesh)
      strips.push({ x: edge, z, mesh })
      scene.add(mesh)
    }
  }
  const ground = new T.Group()
  base.finish(ground, false)
  scene.add(ground)
  return strips
}

export class Harbor {
  private rows = new Map<number, Coast>()
  private ships: T.Group[] = []
  private strips: { z: number; mesh: T.Object3D }[] = []
  private quays: ReturnType<typeof promenade>
  private crossings: { x: number; z: number; span: number; mesh: T.Group }[] = []
  private bulbs = new T.MeshBasicMaterial({ color: 0xffecc8 })
  private cars: Instances
  private headlights: Instances
  private readonly night: { value: number }

  constructor(scene: T.Scene, light: Lighting, blocks: Block[], solids: Solid[], shared?: T.Material) {
    const mat = shared ?? facade(blocks, light)
    this.night = light.uniforms.night
    this.cars = crossingCars(scene, light)
    this.headlights = new Instances(
      scene,
      'Bridge headlights',
      new T.BoxGeometry(0.34, 0.14, 0.11),
      1680,
      this.bulbs,
      false,
      false,
    )
    for (const b of blocks) {
      const row = this.rows.get(b.j) ?? { west: Infinity, east: -Infinity, jersey: westBank, queens: eastBank(b.j) }
      row.west = Math.min(row.west, b.i * AX - 18)
      row.east = Math.max(row.east, (b.i + 1) * AX + 14)
      this.rows.set(b.j, row)
    }
    this.quays = promenade(scene, this.rows, solids)
    const sides = new Map<number, Mass[]>()
    const r = random(12408)
    for (const [j, coast] of this.rows) {
      const z = (j + 0.5) * AZ - 7
      const key = Math.floor(j / 8)
      let strip = sides.get(key)
      if (!strip) sides.set(key, (strip = []))
      for (const s of [-1, 1]) {
        const bank = s === 1 ? coast.queens : coast.jersey
        // Warehouses at the waterline, then clusters of residential towers.
        for (let depth = 0; depth < 15; depth++) {
          const x = bank + s * (50 + depth * 104)
          const density = Math.exp(-(((j - (s === 1 ? -6 : 35)) / 9) ** 2))
          const tower = r() < 0.16 + density * 0.36
          const w = tower ? 25 + r() * 29 : 54 + r() * 37
          const d = tower ? 26 + r() * 24 : 38 + r() * 17
          const h = tower ? 32 + r() * 80 + r() * density * 114 : 8 + r() * 24
          const style = tower ? (r() < 0.5 ? Style.Glass : Style.Condo) : r() < 0.5 ? Style.Loft : Style.Brick
          const color = tower ? (r() < 0.5 ? 0x8c9a9f : 0xbcae9a) : r() < 0.5 ? 0x8b6d5d : 0x76544a
          const add = (y: number, height: number, width: number, depth: number) => {
            strip!.push({
              x,
              y,
              z: z + 7,
              w: width,
              d: depth,
              h: height,
              style,
              color,
              seed: Math.round(r() * 1e7),
              floor: 3.45,
            })
            solid(solids, x, y, z + 7, width, height, depth, tower ? 'glass' : 'brick')
          }
          if (tower) {
            add(0, h * 0.25, w * 1.24, d * 1.22)
            add(h * 0.25, h * 0.75, w, d)
            add(h, 5, w * 0.55, d * 0.5)
          } else add(0, h, w, d)
        }
      }
    }
    for (const [key, masses] of sides) {
      const mesh = shell(masses, mat)
      mesh.name = 'Outer boroughs'
      this.strips.push({ z: (key * 8 + 4) * AZ, mesh })
      scene.add(mesh)
    }
    for (const [kind, j] of [-12, 30, 41].entries()) {
      const row = this.rows.get(j)!
      const mesh = bridge(solids, row.east, row.queens, j * AZ, kind, this.bulbs)
      this.crossings.push({ x: (row.east + row.queens) / 2, z: j * AZ, span: row.queens - row.east, mesh })
      scene.add(mesh)
    }
    scene.add(
      river(
        light,
        solids,
        this.crossings.map((c) => new T.Vector3(c.x, c.span / 2 - 132, c.z)),
      ),
    )
    for (let i = 0; i < 18; i++) {
      const ship = boat(i % 3 === 1, i)
      this.ships.push(ship)
      scene.add(ship)
    }
  }

  inRiver(eye: T.Vector3) {
    if (eye.y > 1.701) return false
    const row = this.rows.get(rowAt(eye.z))
    if (!row) return true
    return (
      (eye.x > row.east && eye.x < row.queens) ||
      (eye.x < row.west && eye.x > row.jersey) ||
      eye.x < row.jersey - 2064 ||
      eye.x > row.queens + 2064
    )
  }

  update(eye: T.Vector3, time: number) {
    for (const { z, mesh } of this.strips) mesh.visible = Math.abs(eye.z - z) < 2800
    for (const { x, z, mesh } of this.quays) mesh.visible = (eye.x - x) ** 2 + (eye.z - z) ** 2 < 390 ** 2
    this.bulbs.color.setScalar(0.74 + this.night.value * 8)
    this.cars.begin()
    this.headlights.begin()
    for (const { x, z, span, mesh } of this.crossings) {
      const d2 = (x - eye.x) ** 2 + (z - eye.z) ** 2
      mesh.visible = d2 < 2650 ** 2
      if (d2 > 1510 ** 2) continue
      const len = span + 72
      for (let lane = 0; lane < 4; lane++) {
        const s = lane < 2 ? -1 : 1
        const carZ = z + (lane - 1.5) * 3.3
        const count = lane % 2 ? 20 : 24
        for (let k = 0; k < count; k++) {
          const progress = T.MathUtils.euclideanModulo(
            time * (12 + lane * 1.55) + ((k + 0.25 * Math.sin(k * 17 + lane)) * len) / count,
            len,
          )
          const dx = (progress - len / 2) * s
          const carX = x + dx
          if ((carX - eye.x) ** 2 + (carZ - eye.z) ** 2 > 1150 ** 2) continue
          const ramp = Math.abs(dx) - (span / 2 - 132)
          const y = 27 - (27 * Math.max(0, ramp)) / 168
          const angle = ramp > 0 ? 0.159 * s * Math.sign(dx) : 0
          const scale = k % 5 ? 1 : 1.17
          this.cars.at(carX, y, carZ, (s * Math.PI) / 2, 1, scale, scale, paints[(k + lane) % paints.length], angle)
          if (this.night.value > 0.2)
            for (const sign of [-1, 1]) {
              const shift = s * 2.36 * scale
              this.headlights.at(
                carX + shift,
                y + 0.79 * scale - Math.sin(angle) * 2.36 * scale,
                carZ + sign * 0.63,
                Math.PI / 2,
                1,
                1,
                1,
                0xfff4de,
              )
              this.headlights.at(
                carX - shift,
                y + 0.75 * scale + Math.sin(angle) * 2.36 * scale,
                carZ + sign * 0.63,
                Math.PI / 2,
                1,
                1,
                1,
                0xe3442d,
              )
            }
        }
      }
    }
    this.headlights.end()
    this.cars.end()
    for (let i = 0; i < this.ships.length; i++) {
      const ship = this.ships[i]
      const direction = i % 4 < 2 ? 1 : -1
      const z = T.MathUtils.euclideanModulo(i * 3523 + time * (i % 3 === 1 ? 5.5 : 11.2) * direction, 8100) - 3530
      const f = T.MathUtils.smoothstep(z, 1320, 3500)
      const x = (i % 2 === 0 ? 1815 - 865 * f : -1920) + direction * (66 + 9 * (i % 4))
      ship.visible = (eye.x - x) ** 2 + (eye.z - z) ** 2 < 1650 ** 2
      if (!ship.visible) continue
      const next = T.MathUtils.smoothstep(z + 5, 1320, 3500)
      const angle = i % 2 === 0 ? Math.atan2(-865 * (next - f), 5) : 0
      ship.position.set(x, tide + 0.016 * Math.sin(time * 1.84 + i), z)
      ship.rotation.set(0, angle + (direction === 1 ? 0 : Math.PI), 0.0027 * Math.sin(time + i), 'YXZ')
    }
  }
}
