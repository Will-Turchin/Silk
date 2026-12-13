import * as T from 'three'
import { haze, Lighting } from '../render/light'
import type { Block, Mass } from './plan'

function heightfield(blocks: Block[]) {
  const w = 1024,
    h = 2048
  const map = new Uint8Array(w * h * 4)
  for (const b of blocks)
    for (const lot of b.lots) {
      const c = new T.Color(lot.color)
      for (const part of lot.tiers) {
        const left = Math.round(512 + (part.x - part.w / 2) * 0.25),
          right = Math.round(left + part.w * 0.25)
        const top = Math.round(900 + (part.z - part.d / 2) * 0.25),
          bottom = Math.round(top + part.d * 0.25)
        for (let v = top; v < bottom; v++)
          for (let u = left; u < right; u++) {
            const i = (u + v * w) * 4
            map[i] = c.r * 255
            map[i + 1] = c.g * 255
            map[i + 2] = c.b * 255
            map[i + 3] = (part.y + part.h) * 0.5
          }
      }
    }
  const tex = new T.DataTexture(map, w, h)
  tex.needsUpdate = true
  return tex
}
const vary = `
varying vec3 posW,sideN;
varying vec2 metric,span;
flat varying vec4 kind;
`
const head =
  haze +
  vary +
  `
uniform sampler2D cityTop;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float bar(float x,float width,float aa){return 1.-smoothstep(width-aa,width+aa,x);}
vec3 reflected(vec3 ray,float distanceToEye){
  vec3 sky=skyline(ray);
  vec3 result=mix(vec3(.09,.112,.125)*(1.-night*.88),sky,smoothstep(-.14,.13,ray.y));
  vec3 offset=posW+sideN*4.;
  float len=4.;
  for(int i=0;i<14;i++){
    len=len*1.31+3.5;
    vec3 samplePos=offset+ray*len;
    vec4 city=texture2D(cityTop,(samplePos.xz*.25+vec2(512.,900.))/vec2(1024.,2048.));
    if(city.a*510.>samplePos.y){
      vec2 tap=vec2(samplePos.x+samplePos.z,samplePos.y)/vec2(2.9,3.8);
      float window=step(.21,fract(tap.x))*step(.27,fract(tap.y));
      vec3 shell=city.rgb*(.22+.5*max(0.,-dot(ray,sunDir)));
      vec3 lit=vec3(.26,.51,.95)*step(.89-.17*night,hash(floor(tap)))*(.15+.31*night);
      vec3 reflectedBlock=mix(shell*(1.-.93*night),vec3(.042,.065,.092)*(1.-night)+lit,window);
      result=mix(reflectedBlock,result,min(.86,.13+len*.0012));
      break;
    }
  }
  return result;
}
`
const surface = `
vec3 toEye=cameraPosition-posW;
float dist=length(toEye);
vec3 V=toEye/max(.001,dist);
float typ=kind.x;
float key=kind.y;
vec2 ma=metric;
vec2 fw=max(vec2(.0001),fwidth(ma));
float grain=hash(floor(ma*19.)+key);
float grit=(grain-.5)*(1.-smoothstep(9.,65.,dist));
vec3 base=diffuseColor.rgb;
vec3 ink=vec3(.039,.05,.063);
float metal=0.,gloss=.79;
vec3 selfLight=vec3(0.);
if(sideN.y>.5){
  vec2 f=fract(ma/2.2);
  vec2 seams=min(f,1.-f);
  float wear=hash(floor(ma/2.2)+key);
  vec3 tar=mix(vec3(.073,.071,.072),vec3(.238,.227,.205),fract(key*15.));
  float occlusion=smoothstep(0.,1.,min(min(ma.x,ma.y),min(span.x-ma.x,span.y-ma.y)));
  base=tar*(.93+.10*wear+grit*.22)*(.67+.33*occlusion);
  base*=1.-.32*bar(min(seams.x,seams.y),.009,.009)*bar(dist,63.,45.);
  if(typ==8.)base*=1.5;
  vec2 inside=min(ma,span-ma);
  float outline=bar(min(inside.x,inside.y),.19,.09);
  selfLight+=night*(vec3(.015,.029,.074)*(.6+wear*.36)+outline*vec3(.047,.084,.14));
  gloss=period>5.5?.26:.88;
}else if(typ==8.){
  float vent=step(.15,fract(ma.y*.7))*step(.18,fract(ma.x*.24));
  base*=.69+.34*bar(fract(ma.x*2.),.82,.01)+grit*.29;
  base*=1.-.66*vent*step(.45,fract(ma.y*8.))*bar(dist,80.,48.);
  metal=.32;
  gloss=.55;
  if(kind.w>10.)selfLight=vec3(1.,.59,.22)*(.12+night)*step(.44,fract(ma.x*.71));
}else{
  bool glass=typ==3., band=typ==4., deco=typ==2., steel=typ==5., condo=typ==6., scaffold=typ==9.;
  // Split lots share a six-metre service lane. The inner faces have a brick
  // loading floor, with shop glass reserved for the street frontage.
  bool service=abs(mod(posW.z,84.)-42.)<3.1 && abs(sideN.z)>.9 && posW.y<4.9;
  bool shop=posW.y<4.9&&!service;
  bool curtain=glass||band||steel||shop;
  float bw=shop?2.88:glass?1.74:steel?2.:deco?2.67:typ==7.?3.81:2.6+fract(key*19.)*.87;
  float cols=max(1.,floor(span.x/bw+.5));
  float floors=max(1.,floor(span.y/kind.z+.5));
  vec2 pitch=span/vec2(cols,floors);
  vec2 g=ma/pitch;
  if(shop)g.y=posW.y/4.9;
  vec2 id=floor(g);
  vec2 uv0=fract(g);
  vec2 edge=min(uv0,1.-uv0);
  vec2 aa=clamp(fw/pitch*.56,.002,.45);
  float rnd=hash(id+key);
  float floorRand=hash(vec2(key*377.,id.y));
  float bay=hash(vec2(id.x,key*551.));
  float fade=smoothstep(.21,.85,max(aa.x,aa.y));
  vec2 border=vec2(.195,.187);
  if(typ==0.)border=vec2(.243,.174);
  if(typ==7.)border=vec2(.107,.159);
  if(deco)border=vec2(.183,.157);
  if(condo)border=vec2(.112,.088);
  if(glass)border=vec2(.027,.046+.13*step(.57,fract(key*9.)));
  if(steel)border=vec2(.079,.117);
  if(band)border=vec2(.025,.184);
  if(scaffold)border=vec2(.034,.05);
  if(shop)border=vec2(.065,.089);
  vec2 hit=smoothstep(border-aa,border+aa,edge);
  float pane=hit.x*hit.y;
  float inset=min((edge.x-border.x)*pitch.x,(edge.y-border.y)*pitch.y);
  float rim=bar(abs(inset),.068,min(.16,fw.x*.5));
  float vert=bar(abs(uv0.x-.5),.014,aa.x);
  float split=bar(abs(uv0.y-.59),.012,aa.y);
  float div=shop||condo||typ==7.?vert:0.;
  if(!curtain)div=max(div,split);
  if(typ==7.)div=max(div,bar(abs(fract(uv0.x*4.)-.5),.025,aa.x*4.));
  float row=fract((ma.y+key)/.105);
  float grout=step(.899,row)+step(.945,fract(ma.x/.264+.5*mod(floor((ma.y+key)/.105),2.)));
  if(typ==0.||typ==7.){
    base*=.79+grit*.38+hash(vec2(floor(ma.x/.264),floor(ma.y/.105)))*.31;
    base+=grout*vec3(.068,.078,.068)*bar(dist,33.,18.);
  }else{
    base*=.94+grit*.19+.08*bay;
    if(!curtain)base*=1.-bar(fract(ma.y*1.95),.038,fw.y)*.26*bar(dist,45.,29.);
  }
  if(deco){
    base*=.75+.3*bar(edge.x,.115,aa.x);
    base=mix(base,base*.25,hit.x);
    base+=bar(edge.x,.035,aa.x)*vec3(.105,.086,.064);
  }
  if(steel)base*=.57+.43*bar(edge.x,.058,aa.x);
  if(glass)base*=mix(.31,1.,bar(edge.x,.042,aa.x));
  if(band)base*=mix(.48,1.,bar(edge.y,.159,aa.y));
  if(scaffold)base=vec3(.28,.24,.19);
  float ledge=bar(abs(uv0.y-border.y+.034),.036,aa.y)*smoothstep(border.x-.065-aa.x,border.x-.065+aa.x,edge.x);
  if(!curtain){base*=1.+ledge*.6; base*=1.-.27*bar(abs(uv0.y-border.y+.097),.024,aa.y)*hit.x;}
  float fine=1.-smoothstep(70.,270.,dist);
  float dirt=hash(vec2(floor(ma.x*3.),key));
  base*=.98-.17*dirt*(1.-uv0.y)*fine;
  vec3 R=reflect(-V,sideN);
  R.y+=(rnd-.5)*.019+sin(ma.x*.48)*.004;
  R.x+=(bay-.5)*.009;
  float graze=pow(1.-abs(dot(sideN,V)),3.);
  vec3 bounced=reflected(normalize(R),dist);
  vec3 tint=mix(vec3(.44,.55,.69),vec3(.81,.88,.92),fract(key*9.));
  vec3 spec=bounced*tint*(.36+.24*rnd+.37*graze)*(curtain?1.:.79);
  // Reproject the view vector into a unit shoebox behind each pane.
  vec3 localView=vec3(dot(V,vec3(sideN.z,0.,-sideN.x)),V.y,abs(dot(V,sideN)));
  vec3 D=-localView/vec3(pitch,4.3);
  vec3 start=vec3(uv0,1.);
  vec3 wallT=(step(vec3(0.),D)-start)/(D+vec3(.00001));
  float contact=min(wallT.x,min(wallT.y,wallT.z));
  vec3 back=start+D*contact;
  float suite=hash(vec2(floor(id.x/3.),id.y)+key);
  float room=step(.88-.245*night,rnd*.39+suite*.25+floorRand*.36);
  if(shop)room=max(.64,room);
  float blinds=step(.64,bay)*step(1.-uv0.y,.13+.71*rnd);
  vec3 interior=mix(vec3(1.,.53,.205),vec3(.78,.88,1.),step(.74,floorRand));
  // Banks of lit offices share a floor color, broken by darker rooms and blinds.
  float district=fract(key*67.);
  vec3 ice=mix(vec3(.13,.42,1.),vec3(.22,.94,1.),district);
  vec3 pearl=mix(vec3(1.,.34,.25),vec3(1.,.87,.58),suite);
  vec3 nightLamp=mix(ice,vec3(.7,.73,1.),step(.48,suite));
  nightLamp=mix(nightLamp,pearl,step(.67,fract(key*28.)*.69+.31*floorRand));
  interior=mix(interior,nightLamp,night);
  float ceiling=step(.992,back.y);
  float lamp=ceiling*step(.36,back.z)*step(back.z,.82)*step(.21,back.x)*step(back.x,.79);
  float desk=step(back.y,.31)*step(.21,back.x)*step(back.x,.87);
  float person=step(abs(back.x-(.5+.31*sin(clockTime*.32+key+id.y))),.061)*step(back.y,.58)*step(.87,rnd);
  float detail=(.36+.22*back.y+.25*ceiling+lamp*1.86)*(1.-.81*max(person,desk));
  detail=mix(detail,.73+.18*sin(ma.y*139.)*fine,blinds);
  float temperature=mix(.16,.89,hash(id*vec2(.7,1.1)+key*31.));
  interior*=mix(.405,detail,fine)*room*(.33+night*.93)*temperature;
  if(shop){
    vec2 wall=vec2(back.x+.34*back.z,back.y);
    float shelves=step(.12,wall.y)*step(wall.y,.62)*step(.18,fract(wall.y*9.));
    float merchandise=step(.25,fract(wall.x*18.))*hash(floor(wall*vec2(18.,9.))+key);
    interior*=.85+lamp-shelves*(.62-merchandise*.37);
    interior+=vec3(.96,.76,.49)*lamp*.75;
  }
  if(scaffold)spec*=.1;
  if(night>.1){
    vec3 accent=district<.28?vec3(1.,.018,.19):district<.57?vec3(.47,.056,1.):vec3(.014,.64,1.);
    float upward=smoothstep(15.,192.,posW.y);
    vec3 wash=mix(vec3(.028,.069,.21), vec3(.075,.031,.17),fract(key*137.));
    vec2 ends=min(ma,span-ma);
    float trim=bar(ends.x,.24,min(.52,fw.x*.65));
    float roofline=bar(span.y-ma.y,.28,min(.42,fw.y*.6));
    float banded=step(.975,fract((id.y+key*8.)*.113))*step(.75,fract(key*41.));
    float truss=bar(abs(fract(ma.x/2.9+ma.y*.22)-.5),.2,.04);
    float cornice=bar(abs(span.y-ma.y-2.1),.83,.14)*truss*step(.75,fract(key*21.));
    float light=max(max(trim*step(.66,fract(key*7.)),roofline*step(.41,fract(key*43.))),cornice);
    light*=1.-smoothstep(.38,2.6,fw.x);
    light*=step(19.,kind.w);
    float edgeLight=exp(-ends.x*.53)+exp(-ends.y*.69);
    float shaft=step(.87,bay)*(.2+.8*upward);
    base*=mix(vec3(1.),vec3(.31,.36,.58),night);
    vec3 neon=accent*(light*1.9+edgeLight*.047+shaft*.033);
    float spill=.26*exp(-abs(posW.y-7.)*.094);
    float reflection=clamp(.5+.5*sin(ma.x*.56+key*124.)+bay*.3,0.,1.);
    spec=mix(spec,spec*.58+wash*(.048+.107*upward+.15*graze+shaft*.37)+accent*reflection*spill,night);
    selfLight+=night*(neon+wash*(.038+.089*graze)+accent*spill*.4);
    interior*=1.+night*(banded*1.5+floorRand*.41+fract(key*23.)*.38-.60);
    if(shop)interior+=accent*.24*night;
  }
  vec3 windows=interior+spec+vec3(.008,.013,.021)*(1.-night);
  float shade=smoothstep(.0,.087,inset);
  windows*=mix(1.,.52+.48*shade,fine);
  float panes=pane*(1.-div*.87);
  base=mix(base,ink,rim*.92);
  base=mix(base,vec3(.019,.027,.036),panes);
  selfLight+=windows*panes;
  base=mix(base,vec3(.103,.119,.137),fade*.7);
  metal=mix(.06,.43,panes);
  gloss=mix(.74,.25,panes);
  float grime=smoothstep(.15,4.,posW.y);
  float canyon=mix(.64,1.,smoothstep(.1,75.,posW.y));
  base*=canyon*(.71+.29*grime);
  selfLight*=.72+.28*canyon;
  if(service){
    vec2 brick=vec2(ma.x/.247,ma.y/.095);
    brick.x+=.5*mod(floor(brick.y),2.);
    vec2 mortar=smoothstep(vec2(.030,.088)-fw*4.,vec2(.030,.088)+fw*4.,fract(brick));
    float patina=hash(floor(brick)+key)+grit;
    base=mix(vec3(.29,.23,.177),vec3(.19,.079,.045),fract(key*143.));
    base=base*(.72+.33*patina)+.076*(1.-mortar.x*mortar.y);
    base*=(.32+.68*grime)*(.89+.11*sin(ma.x*1.73)-.15*dirt);
    selfLight=vec3(0.);
    gloss=.88;
    metal=.02;
  }
}
diffuseColor.rgb=base;
totalEmissiveRadiance+=selfLight;
`
export function facade(blocks: Block[], light: Lighting) {
  const cityTop = heightfield(blocks)
  const mat = new T.MeshStandardMaterial()
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light.uniforms, { cityTop: { value: cityTop } })
    shader.vertexShader =
      vary +
      'attribute vec4 metadata;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec3 dims=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
    span=abs(normal.y)>.5?dims.xz:abs(normal.x)>.5?dims.zy:dims.xy;
    metric=uv*span;
    kind=metadata;
    posW=(instanceMatrix*vec4(position,1.)).xyz;
    sideN=normal;`,
      )
    shader.fragmentShader =
      head +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + surface)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gloss;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
        .replace(
          '#include <opaque_fragment>',
          `
          // Cap subpixel radiance before bloom, particularly on grazing panes.
          outgoingLight = min(outgoingLight,vec3(mix(4.,.44,night*smoothstep(205.,680.,dist))));
          #include <opaque_fragment>`,
        )
  }
  return mat
}

const matrix = new T.Matrix4(),
  color = new T.Color()
export function shell(masses: Mass[], mat: T.Material) {
  const geom = new T.BoxGeometry()
  const data = new Float32Array(masses.length * 4)
  const mesh = new T.InstancedMesh(geom, mat, masses.length)
  masses.forEach((m, i) => {
    mesh.setMatrixAt(i, matrix.makeScale(m.w, m.h, m.d).setPosition(m.x, m.y + m.h * 0.5, m.z))
    mesh.setColorAt(i, color.set(m.color))
    data.set([m.style, (m.seed % 8963) / 8963, m.floor, m.h], i * 4)
  })
  geom.setAttribute('metadata', new T.InstancedBufferAttribute(data, 4))
  mesh.castShadow = mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}
