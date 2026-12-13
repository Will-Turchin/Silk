import * as T from 'three'
import { random } from '../world/plan'

type Pen = CanvasRenderingContext2D
const scarlet = '#ff0732'
function plate(width: number, height: number, draw: (c: Pen) => void) {
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  const ctx = sheet.getContext('2d')!
  ctx.fillStyle = '#06060f'
  ctx.fillRect(0, 0, width, height)
  draw(ctx)
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  map.anisotropy = 8
  return map
}
function web(c: Pen, x: number, y: number, step: number, count: number) {
  c.save()
  c.translate(x, y)
  c.strokeStyle = '#69152c'
  c.lineWidth = 3.7
  const spokes = 14
  const angle = (2 * Math.PI) / spokes
  for (let i = 0; i < spokes; i++) {
    c.rotate(angle)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(0, step * count)
    for (let n = 1; n <= count; n++) {
      const r = step * n
      c.moveTo(0, r)
      c.quadraticCurveTo(-r * 0.29 * Math.sin(angle), r * 0.82, -r * Math.sin(angle), r * Math.cos(angle))
    }
    c.stroke()
  }
  c.restore()
}
export function mask() {
  return plate(1536, 768, (c) => {
    web(c, 768, 387, 89, 12)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(768, 389)
      c.scale(side, 1)
      const lens = new Path2D(
        'M 17 33 C 40 -48 124 -115 273 -166 C 257 -98 257 0 222 72 C 178 158 65 177 21 94 Q 10 72 17 33Z',
      )
      c.lineJoin = 'round'
      c.lineWidth = 31
      c.strokeStyle = '#020109'
      c.stroke(lens)
      c.fillStyle = scarlet
      c.fill(lens)
      c.clip(lens)
      c.fillStyle = '#a40023'
      c.fill(new Path2D('M0 109 L300 -53 L300 200 L0 200 Z'))
      const white = new Path2D(
        'M 42 43 Q 83 -46 229 -119 C 223 -55 227 9 197 61 C 160 121 88 138 46 81 Q 35 63 42 43Z',
      )
      c.lineWidth = 14
      c.stroke(white)
      const shine = c.createLinearGradient(0, -107, 50, 117)
      shine.addColorStop(0, '#b2e4ff')
      shine.addColorStop(0.45, '#ffffff')
      shine.addColorStop(1, '#b3c2ee')
      c.fillStyle = shine
      c.fill(white)
      c.clip(white)
      c.fillStyle = '#ffffffa9'
      c.fill(new Path2D('M0 48 L255 -103 L255 -84 L0 59Z M0 74 L255 -58 L198 3 L0 100Z'))
      c.restore()
    }
  })
}
function spider(c: Pen, x: number, y: number, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  const r = random(137)
  c.strokeStyle = c.fillStyle = scarlet
  // A dry circular brush line, loose overspray and a few long runs of paint.
  for (let i = 0; i < 39; i++) {
    c.beginPath()
    const a = r() * 6.28
    c.arc(r() * 8 - 4, r() * 12 - 6, 152 + r() * 20, a, a + 0.44 + r() * 3.8)
    c.lineWidth = r() * 6 + 0.7
    c.stroke()
  }
  for (let i = 0; i < 610; i++) {
    const a = r() * 6.28,
      d = 161 + (r() - 0.5) * 122
    c.beginPath()
    c.arc(Math.sin(a) * d, Math.cos(a) * d, r() ** 3 * 3 + 0.35, 0, 6.29)
    c.fill()
  }
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    const limbs = [
      'M0 -40 L76 -83 L123 -153 L104 -65 L13 -9Z',
      'M7 -9 L99 -48 L215 -130 L125 -24 L8 14Z',
      'M0 5 L116 10 L164 138 L97 39 L0 23Z',
      'M0 12 L81 66 L74 215 L55 81 L0 42Z',
    ]
    for (const path of limbs) c.fill(new Path2D(path))
    for (let i = 0; i < 7; i++) {
      const px = 12 + r() * 89,
        py = Math.sqrt(158 ** 2 - px ** 2)
      c.fillRect(px, py, 1 + r() * 3, r() * 53)
    }
    c.restore()
  }
  c.fill(new Path2D('M-25 -52 L-6 -41 L22 -54 L32 -14 L21 9 L43 55 L0 116 L-45 55 L-22 9 L-35 -9Z'))
  c.restore()
}
export function jersey() {
  return plate(1536, 1024, (c) => {
    for (const s of [-1, 1]) {
      c.save()
      c.translate(768, 0)
      c.scale(s, 1)
      c.fillStyle = scarlet
      c.fill(new Path2D('M192 0 H563 L614 223 L483 165 L410 326 L377 169 L235 307 L293 119 L175 153Z'))
      c.fillStyle = '#990121'
      c.fill(new Path2D('M210 447 L375 338 L482 462 L377 413 L245 627 L287 486Z'))
      c.restore()
    }
    spider(c, 768, 338, 0.99)
    spider(c, 0, 364, 1.13)
    spider(c, 1536, 364, 1.13)
  })
}
// Screen-space bands keep the rim on the silhouette during the camera roll.
export function print(dye: number, map?: T.Texture) {
  return new T.ShaderMaterial({
    uniforms: { dye: { value: new T.Color(dye) }, ink: { value: map ?? null } },
    defines: map ? { ART: 1 } : {},
    vertexShader: `
      varying vec2 st;
      varying vec3 n,eye;
      void main(){
        st=uv;
        n=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform vec3 dye;
      uniform sampler2D ink;
      varying vec2 st;
      varying vec3 n,eye;
      void main(){
        vec3 albedo=dye;
        #ifdef ART
          albedo*=texture2D(ink,st).rgb;
        #endif
        vec3 N=normalize(n);
        float f=abs(dot(normalize(eye),N));
        float l=dot(N,normalize(vec3(-.5,.82,.25)));
        float key=smoothstep(.12,.17,l)*.32+smoothstep(.53,.57,l)*.56+smoothstep(.86,.91,l)*.38;
        vec3 light=mix(vec3(.018,.087,.24),vec3(.23,.006,.058),smoothstep(.02,.42,N.x));
        vec3 edge=mix(vec3(.028,.55,1.),vec3(1.,.015,.089),smoothstep(-.04,.22,N.x));
        float contour=1.-smoothstep(.22,.28,f);
        vec3 color=albedo*(.54+key*.59)+vec3(.0015,.0014,.005)+light*(.05+key*.29);
        color+=light*(1.-smoothstep(.38,.43,f))*.65+edge*contour*.89;
        color*=.38+.62*smoothstep(.025,.11,f);
        if(albedo.g>.21)color=albedo*1.51;
        gl_FragColor=vec4(color,1.);
      }`,
  })
}
