import {
  Bone,
  BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  MeshStandardMaterial,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from 'three'

// Hardware, fabric and piping share a single draw per limb. The fourth value is
// emissive intensity for the optical thread in the back of the glove.
type Finish = [number, number, number, number]
export const fabric: Finish = [0x0a0a13, 0.77, 0.02, 0]
export const knit: Finish = [0x10101d, 0.74, 0.01, 0]
export const rubber: Finish = [0x080711, 0.62, 0.05, 0]
export const leather: Finish = [0x13111c, 0.47, 0.06, 0]
export const carbon: Finish = [0x121223, 0.32, 0.5, 0]
export const ivory: Finish = [0xee002c, 0.43, 0.16, 0.49]
export const titanium: Finish = [0x800427, 0.33, 0.72, 0]
export const flare: Finish = [0xff0432, 0.42, 0.07, 0.69]
export const glow: Finish = [0xff133c, 0.27, 0.12, 1.4]
export const hem: Finish = [0x8d0c28, 0.66, 0, 0]

export function suitMaterial() {
  // Bias-cut twill, packed as dye and displacement. Mipmaps keep the weave
  // from shimmering during a dive.
  const size = 128
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (Math.PI * (x + y)) / 4,
        v = (Math.PI * (x - y)) / 4
      const top = Math.sin(u / 2) * Math.sin(v / 2)
      const h =
        0.5 +
        0.22 * Math.sin(((x + 2 * y) * Math.PI) / 8) +
        0.22 * (top > 0 ? Math.cos(u) : Math.cos(v)) +
        0.06 * Math.sin(198 * x + 1121 * y)
      data.set([h * 255, 255, 255, 255], 4 * (y * size + x))
    }
  const weave = new DataTexture(data, size, size)
  weave.wrapS = weave.wrapT = RepeatWrapping
  weave.magFilter = LinearFilter
  weave.minFilter = LinearMipmapLinearFilter
  weave.generateMipmaps = weave.needsUpdate = true
  const material = new MeshStandardMaterial({ vertexColors: true, bumpMap: weave, bumpScale: 0.00034 })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 finish; varying vec3 cloth;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncloth = finish;')
    shader.fragmentShader =
      'varying vec3 cloth;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float grain = texture2D(bumpMap,vBumpMapUv).r;
        diffuseColor.rgb *= 1.0 + (grain-.5)*smoothstep(.32,.68,cloth.r)*.74;
        totalEmissiveRadiance += diffuseColor.rgb*(cloth.b+.05);
      `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
        #include <metalnessmap_fragment>
        roughnessFactor = cloth.r + .08*(grain-.5);
        metalnessFactor = cloth.g;
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec3 n0 = normal;
        #include <normal_fragment_maps>
        normal = normalize(mix(n0,normal, smoothstep(.32,.76,cloth.r)));
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
          float edge=1.-abs(dot(n0,normalize(vViewPosition)));
          vec3 rim=mix(vec3(.58,.012,.077),vec3(.025,.31,.78),smoothstep(-.6,.5,n0.x));
          outgoingLight+=rim*(smoothstep(.52,.64,edge)*.17+smoothstep(.78,.82,edge)*.6)+vec3(.003,.003,.012)*step(.24,n0.y);
          #include <opaque_fragment>`,
        )
  }
  return material
}

// All patterns below are in millimetres. A ring is a cross section along
// the Z axis, with an optional skin weight for a second joint.
export type Ring = [z: number, rx: number, ry: number, x?: number, y?: number, weight?: number]
export class Pattern {
  readonly bones: Bone[] = []
  private pivots: Vector3[] = []
  private positions: number[] = []
  private color: number[] = []
  private finish: number[] = []
  private uv: number[] = []
  private joint: number[] = []
  private weight: number[] = []
  private index: number[] = []

  pivot(parent: number, x: number, y: number, z: number) {
    const bone = new Bone()
    const pivot = new Vector3(x, y, z).multiplyScalar(0.001)
    bone.position.copy(pivot)
    if (parent >= 0) {
      bone.position.sub(this.pivots[parent])
      this.bones[parent].add(bone)
    }
    this.pivots.push(pivot)
    return this.bones.push(bone) - 1
  }

  loft(primary: number, finish: Finish, rings: Ring[], n = 14, square = 1, secondary = primary) {
    const [rgb, r, m, e] = finish
    const c = new Color(rgb)
    const power = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), square)
    let count = 0
    const circumference = Math.max(...rings.map((a) => a[1] + a[2])) * Math.PI
    for (const [z, rx, ry, x = 0, y = 0, w = 0] of rings) {
      const start = this.positions.length / 3
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n - Math.PI / 2
        this.positions.push((x + rx * power(Math.cos(a))) * 0.001, (y + ry * power(Math.sin(a))) * 0.001, z * 0.001)
        this.color.push(c.r, c.g, c.b)
        this.finish.push(r, m, e)
        this.uv.push(((i / n - 0.5) * circumference) / 34, z / 34)
        this.joint.push(primary, secondary, 0, 0)
        this.weight.push(1 - w, w, 0, 0)
        if (count) {
          const a = start + i,
            b = start + ((i + 1) % n)
          this.index.push(a - n, b - n, a, a, b - n, b)
        }
      }
      count++
    }
  }

  // Rounded strip with beveled ends. Useful for piping and mechanical insets.
  strip(bone: number, finish: Finish, a: number[], b: number[], width: number, height = width, n = 8) {
    const [x, y, z] = a,
      [u, v, w] = b
    const cap = Math.min(1.3, (w - z) * 0.22)
    this.loft(
      bone,
      finish,
      [
        [z, 0.1, 0.1, x, y],
        [z + cap, width, height, x, y],
        [w - cap, width, height, u, v],
        [w, 0.1, 0.1, u, v],
      ],
      n,
      0.67,
    )
  }

  mesh(material: MeshStandardMaterial) {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.color, 3))
    geo.setAttribute('finish', new Float32BufferAttribute(this.finish, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('skinIndex', new Uint16BufferAttribute(this.joint, 4))
    geo.setAttribute('skinWeight', new Float32BufferAttribute(this.weight, 4))
    geo.setIndex(this.index)
    geo.computeVertexNormals()
    const mesh = new SkinnedMesh(geo, material)
    mesh.add(this.bones[0])
    mesh.bind(new Skeleton(this.bones))
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}
