import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

export const skies = ['Golden hour', 'Midday', 'Sunset', 'Blue hour', 'Night', 'Overcast', 'Light rain'] as const
// Linear sunlight, sky and grade are a single per-condition lighting rig.
const grades = [
  [0xffc580, 5.65, 0xbddaff, 0xb2becf, 1.52, 0xf6dcc2, 2690, 1.04, 0, 0.34],
  [0xfff3e1, 3.7, 0xc5e1ff, 0xdfdbcd, 1.96, 0xc0dcf3, 2700, 0.98, 0, 1.65],
  [0xff9754, 3.8, 0xb4c4fc, 0xc2857c, 1.02, 0xfda97f, 2250, 1.11, 0.29, 0.18],
  [0xadbafc, 0.85, 0x9cbcff, 0xa27886, 0.91, 0x968cbb, 2230, 1.13, 0.65, 0.25],
  [0x87ceff, 1.25, 0x789aff, 0xc8589d, 0.56, 0x514b95, 1590, 1.01, 1, 0.53],
  [0xfff6ee, 0.67, 0xdeedff, 0xd2c7bd, 2.14, 0xc3d1da, 1680, 1, 0, 0.82],
  [0xc4d8e5, 0.44, 0xb3cded, 0xa4a3ac, 1.31, 0x97a5b9, 1190, 1.01, 0.42, 0.9],
]
// One sun sampled at two texel densities. The second light only contributes depth.
const lightCode = T.ShaderChunk.lights_fragment_begin
const first = lightCode.indexOf('#if ( NUM_DIR_LIGHTS > 0 )')
const last = lightCode.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )', first)
function cascade(n: number) {
  return `
  DirectionalLightShadow sm${n} = directionalLightShadows[${n}];
  visibility${n}=getShadow(directionalShadowMap[${n}],sm${n}.shadowMapSize,sm${n}.shadowIntensity,
    sm${n}.shadowBias,sm${n}.shadowRadius,vDirectionalShadowCoord[${n}]);`
}
T.ShaderChunk.lights_fragment_begin =
  lightCode.slice(0, first) +
  `
#if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
  getDirectionalLightInfo(directionalLights[0],directLight);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 2
  if(receiveShadow && directLight.visible){
    vec2 offset=abs(vDirectionalShadowCoord[0].xy-.5);
    float weight=smoothstep(.405,.49,max(offset.x,offset.y));
    float visibility0=1.,visibility1=1.;
    if(weight<1.){${cascade(0)}}
    if(weight>0.){${cascade(1)}}
    directLight.color*=mix(visibility0,visibility1,weight);
  }
  #endif
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif
` +
  lightCode.slice(last)
// Haze has a slow initial rise and then seals the distant skyline.
T.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
float fd=max(0.,vFogDepth-fogNear)/fogFar;
vec3 scattering=mix(fogColor*vec3(.24,.85,1.29),fogColor,smoothstep(.05,.43,fd));
gl_FragColor.rgb=mix(gl_FragColor.rgb,scattering,clamp(fd*(.85+1.25*fd),0.,1.));
#endif
`
export const haze = `
uniform sampler2D panorama;
uniform vec3 horizonTone;
uniform float period;
uniform float night;
uniform vec3 sunDir;
uniform float clockTime;
vec3 skyline(vec3 dir){
  float az=atan(dir.x,-dir.z);
  float elev=asin(clamp(dir.y,-1.,1.));
  float offset=period<.5?.006:0.;
  vec2 coord=vec2(.59961+(az-atan(sunDir.x,-sunDir.z))*.159155,
    .5+max(0.,elev-offset)*.31831);
  vec3 raw=texture2D(panorama,coord).rgb;
  vec3 sky=raw*vec3(.50,.36,.25);
  float glow=max(dot(dir,sunDir),0.);
  if(period<.5){
    sky*=mix(vec3(1.2,.97,.81),vec3(.43,.89,1.66),smoothstep(.11,.52,elev));
    float disk=max(0.,dot(dir,normalize(vec3(sunDir.x,.132,sunDir.z))));
    sky+=pow(disk,27.)*vec3(1.36,.43,.075)+pow(disk,940.)*vec3(6.,2.3,.56)
        +vec3(22.,14.,7.)*smoothstep(.99989,.99995,disk)+vec3(.97,.46,.18)*(1.-smoothstep(-.12,.22,elev));
  }
  else if(period<1.5){
    float cover=clamp((raw.r-raw.b*.72)*.52,0.,.7);
    sky=mix(vec3(.146,.443,.92),vec3(1.48,1.62,1.96),cover)+pow(glow,500.)*6.;
  }
  else if(period<2.5)sky=sky*vec3(1.,.48,.38)+vec3(.25,.062,.07)*(1.-max(dir.y,0.));
  else if(period<4.5){
    sky=mix(vec3(.016,.056,.15),vec3(.28,.18,.26),pow(1.-max(0.,dir.y),4.))
      *mix(1.,.094,step(3.5,period))+min(raw,vec3(3.))*.06*(1.-night);
    if(period>3.5){
      float e=max(0.,dir.y);
      vec3 wash=mix(vec3(.079,.064,.232),vec3(.004,.017,.091),smoothstep(.0,.28,e));
      sky=mix(wash,vec3(.002,.004,.042),smoothstep(.22,.8,e));
      sky+=vec3(.092,.008,.076)*pow(max(0.,dir.x*.92+dir.z*.38),4.)*exp(-e*3.4);
      float cloud=clamp(dot(raw,vec3(.73,.53,.2)),0.,1.);
      sky+=vec3(.016,.018,.063)*floor(cloud*6.)*.166*(1.-smoothstep(.13,.57,e));
    }
  }else sky=vec3(.74,.82,.94)*(.45+.29*min(raw.b,2.8))*(period>5.5?.52:1.);
  return mix(horizonTone,min(sky,vec3(28.)),smoothstep(-.018,.12,elev));
}`
export class Lighting {
  fog = new T.Fog(0xf7cfa8, 15, 2350)
  sun = new T.DirectionalLight()
  distant = new T.DirectionalLight()
  fill = new T.HemisphereLight()
  exposure = 1.04
  uniforms = {
    period: { value: 0 },
    night: { value: 0 },
    sunDir: { value: new T.Vector3() },
    horizonTone: { value: this.fog.color },
    clockTime: { value: 0 },
    panorama: { value: null as T.Texture | null },
  }
  constructor(scene: T.Scene, camera: T.PerspectiveCamera, quality: number) {
    scene.fog = this.fog
    scene.add(this.sun, this.distant, this.sun.target, this.distant.target, this.fill)
    for (const [light, range, size] of [
      [this.sun, 83, [1024, 1536, 2048][quality]],
      [this.distant, 580, [1024, 2048, 3072][quality]],
    ] as const) {
      light.castShadow = true
      const s = light.shadow
      s.mapSize.set(size, size)
      Object.assign(s.camera, { left: -range, right: range, top: range, bottom: -range, near: 5, far: 2600 })
      s.camera.updateProjectionMatrix()
      s.bias = -0.00005
      s.normalBias = (range / size) * 1.5
      s.radius = 1.45
    }
    const dome = new T.Mesh(
      new T.SphereGeometry(3050, 44, 28),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: this.uniforms,
        vertexShader: `varying vec3 ray; void main(){
        ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        #ifdef USE_REVERSED_DEPTH_BUFFER
        gl_Position.z=0.;
        #else
        gl_Position.z=gl_Position.w;
        #endif
      }`,
        fragmentShader:
          haze +
          `
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        vec3 c=skyline(dir);
        if(period>3.5 && period<4.5){
          vec2 uv=vec2(atan(dir.x, dir.z),asin(dir.y))*232.;
          vec2 id=floor(uv);
          float f=fract(sin(dot(id,vec2(12.95,78.23)))*45937.37);
          float star=1.-smoothstep(0.,.21,length(fract(uv)-.5));
          c+=vec3(.53,.83,1.5)*star*step(.976,f)*smoothstep(.12,.45,dir.y);
          vec3 moon=normalize(vec3(-.39,.23,1.));
          float d=length(dir-moon);
          c+=vec3(.26,.48,1.)*(exp(-d*11.)+exp(-d*38.));
          c+=vec3(1.23,1.6,2.)*(1.-smoothstep(.063,.064,d));
        }
        gl_FragColor=vec4(c,1.);
      }`,
      }),
    )
    dome.frustumCulled = false
    dome.renderOrder = 999
    scene.add(dome)
    this.set(0)
  }
  async load() {
    const sky = await new HDRLoader().loadAsync('./sky.hdr')
    sky.wrapS = T.RepeatWrapping
    sky.generateMipmaps = true
    sky.minFilter = T.LinearMipmapLinearFilter
    this.uniforms.panorama.value = sky
  }
  set(i: number) {
    const [tone, power, sky, ground, fill, fog, far, exposure, night, alt] = grades[i]
    this.uniforms.period.value = i
    this.uniforms.night.value = night
    this.uniforms.sunDir.value.set(0.58, alt, -0.8146).normalize()
    this.sun.color.set(tone)
    this.distant.color.set(tone)
    this.sun.intensity = power
    this.distant.intensity = power
    this.fill.color.set(sky)
    this.fill.groundColor.set(ground)
    this.fill.intensity = fill
    this.fog.color.set(fog)
    this.fog.far = far
    this.exposure = exposure
    this.distant.shadow.needsUpdate = true
  }
  update(eye: T.Vector3, time: number) {
    this.uniforms.clockTime.value = time
    for (const lamp of [this.sun, this.distant]) {
      if (lamp === this.distant) {
        lamp.shadow.autoUpdate = false
        if (lamp.target.position.distanceToSquared(eye) < 54 * 54 && lamp.shadow.map) continue
        lamp.shadow.needsUpdate = true
      }
      const dir = this.uniforms.sunDir.value
      const step = (lamp.shadow.camera.right * 2) / lamp.shadow.mapSize.x
      const u = new T.Vector3().crossVectors(dir, T.Object3D.DEFAULT_UP).normalize()
      const v = new T.Vector3().crossVectors(dir, u)
      lamp.target.position
        .copy(u)
        .multiplyScalar(Math.round(u.dot(eye) / step) * step)
        .addScaledVector(v, Math.round(v.dot(eye) / step) * step)
        .addScaledVector(dir, eye.dot(dir))
      lamp.position.copy(lamp.target.position).addScaledVector(dir, 1270)
    }
  }
}
