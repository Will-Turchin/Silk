import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const screen = `varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
const glow = `varying vec2 st;
uniform sampler2D frame;
uniform vec2 axis;
uniform float firstPass;
vec3 extract(vec2 p){
  vec3 c=texture2D(frame,p).rgb;
  return firstPass>.5?clamp(c-.56,vec3(0.),vec3(7.)):c;
}
void main(){
  vec3 c=extract(st)*.204;
  for(int i=1;i<6;i++){
    float n=float(i);
    c+=(extract(st+axis*n)+extract(st-axis*n))*.201*exp(-n*n*.132);
  }
  gl_FragColor=vec4(c,1.);
}`
const final = `varying vec2 st;
uniform sampler2D frame,shimmer;
uniform float blur,rain,t,velocity,kick;
uniform vec2 pixel,travel;
float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec2 uv=st-.5;
  float r=dot(uv,uv);
  // Offset the red and blue plates near the frame edges, leaving the aim point sharp.
  vec2 slip=pixel*vec2(1.,-.31)*(.48+4.1*r+velocity*1.3+kick*4.);
  vec3 c=vec3(texture2D(frame,st+slip).r,texture2D(frame,st).g,texture2D(frame,st-slip).b);
  if(blur>.005){
    vec2 shift=(uv-travel)*r*blur*.017;
    vec3 sum=vec3(0.);
    for(int i=-3;i<=3;i++)sum+=texture2D(frame,st+float(i)*shift).rgb;
    c=mix(c,sum/7.,.57);
  }
  vec3 glare=texture2D(shimmer,st).rgb;
  c+=glare*.37;
  c*=1.05-.71*r;
  // Color speed strokes are sampled on twos. Their tails taper out before the center.
  float rush=max(velocity,kick);
  if(rush>.02){
    vec2 p=uv*vec2(1.,pixel.x/pixel.y);
    float a=atan(p.y,p.x)*96.;
    float ray=noise(vec2(floor(a),floor(12.*t)));
    float brush=1.-smoothstep(.045,.18,abs(fract(a)-.5));
    float trail=brush*step(.84,ray)*smoothstep(.073,.36,r)*rush;
    c+=mix(vec3(.21,.66,1.),vec3(1.,.065,.19),step(.93,ray))*trail*.77;
  }
  if(rain>.1){
    vec2 p=vec2((uv.x+uv.y*.12)*435.,uv.y*28.+t*33.);
    float f=noise(floor(p));
    c+=.085*step(.96,f)*smoothstep(.47,.5,fract(p.x))*(1.-fract(p.y));
  }
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  gl_FragColor.rgb=gl_FragColor.rgb*vec3(1.018,.98,1.055)+vec3(.0018,.0014,.006);
  #include <colorspace_fragment>
  vec3 col=gl_FragColor.rgb;
  float lum=dot(col,vec3(.24,.62,.14));
  float edge=smoothstep(.108,.39,fwidth(lum));
  vec2 screen=gl_FragCoord.xy;
  float paper=noise(screen);
  // Rotated Ben-Day screen, ink trap and diagonal hatching in the lower midtones.
  vec2 tile=mat2(.866,.5,-.5,.866)*screen/4.65;
  float shade=1.-smoothstep(.24,.71,lum);
  float dots=1.-smoothstep(.256*shade,.256*shade+.165,length(fract(tile)-.5));
  float hatch=1.-smoothstep(.06,.23,abs(fract((screen.x-screen.y*.77)/7.)-.5));
  col=mix(vec3(lum),col,1.16);
  col*=1.-.18*shade*dots-.088*hatch*(1.-smoothstep(.115,.27,lum));
  col+=vec3(.013,.007,.032)*shade*(1.-dots);
  col=mix(col,vec3(.012,.009,.049),edge*.43*(1.-smoothstep(.52,.92,lum)));
  gl_FragColor.rgb=col+(paper-.5)*.033;
}`
function target(samples = 0) {
  return new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: samples > 0, samples })
}
export class Film {
  renderer = new T.WebGLRenderer({ powerPreference: 'high-performance', antialias: false, reversedDepthBuffer: true })
  frame = target(2)
  a = target()
  b = target()
  uniforms = {
    frame: { value: this.frame.texture },
    shimmer: { value: this.b.texture },
    axis: { value: new T.Vector2() },
    firstPass: { value: 1 },
    blur: { value: 0 },
    velocity: { value: 0 },
    kick: { value: 0 },
    travel: { value: new T.Vector2() },
    rain: { value: 0 },
    t: { value: 0 },
    pixel: { value: new T.Vector2() },
  }
  glow = new T.ShaderMaterial({
    vertexShader: screen,
    fragmentShader: glow,
    uniforms: this.uniforms,
    depthTest: false,
  })
  final = new T.ShaderMaterial({
    vertexShader: screen,
    fragmentShader: final,
    uniforms: this.uniforms,
    depthTest: false,
  })
  quad = new FullScreenQuad(this.glow)
  scale = 1
  constructor() {
    const r = this.renderer
    if (r.capabilities.reversedDepthBuffer) {
      this.frame.depthTexture = new T.DepthTexture(1, 1, T.FloatType)
    }
    r.info.autoReset = false
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFSoftShadowMap
    r.toneMapping = T.ACESFilmicToneMapping
    document.body.prepend(r.domElement)
  }
  resize(scale: number, quality: number) {
    const ratio = Math.min(devicePixelRatio, 1.5) * scale
    const w = Math.max(1, Math.round(innerWidth * ratio)),
      h = Math.max(1, Math.round(innerHeight * ratio))
    this.scale = scale
    this.renderer.setSize(w, h, false)
    const samples = quality === 2 ? 4 : quality === 1 ? 2 : 0
    if (samples !== this.frame.samples) {
      this.frame.dispose()
      this.frame.samples = samples
    }
    this.frame.setSize(w, h)
    this.a.setSize(Math.ceil(w / 5), Math.ceil(h / 5))
    this.b.setSize(this.a.width, this.a.height)
    this.uniforms.pixel.value.set(1 / w, 1 / h)
  }
  draw(scene: T.Scene, camera: T.Camera, exposure: number, blur: number, time: number, rain: boolean) {
    const r = this.renderer,
      u = this.uniforms
    r.info.reset()
    r.setRenderTarget(this.frame)
    r.render(scene, camera)
    r.setRenderTarget(this.a)
    this.quad.material = this.glow
    u.firstPass.value = 1
    u.axis.value.set(0.89 / this.a.width, 0)
    this.quad.render(r)
    r.setRenderTarget(this.b)
    u.frame.value = this.a.texture
    u.firstPass.value = 0
    u.axis.value.set(0, 0.89 / this.a.height)
    this.quad.render(r)
    u.frame.value = this.frame.texture
    u.blur.value = blur
    u.t.value = time
    u.rain.value = +rain
    r.toneMappingExposure = exposure
    r.setRenderTarget(null)
    this.quad.material = this.final
    this.quad.render(r)
  }
}
