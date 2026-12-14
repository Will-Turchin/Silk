Shader "Silk/City" {
 SubShader {
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma target 3.5
   #pragma multi_compile_instancing
   #include "UnityCG.cginc"
   #include "Print.cginc"
   sampler2D _Posters;
   float4 _PoseShadow;
   struct Vertex {
    float4 vertex:POSITION; float3 normal:NORMAL; float4 color:COLOR; float4 panel:TEXCOORD0;
    UNITY_VERTEX_INPUT_INSTANCE_ID
   };
   struct Pixel {
    float4 pos:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float4 tint:COLOR;
    float4 face:TEXCOORD2; float3 local:TEXCOORD3;
   };
   Pixel vert(Vertex v) {
    UNITY_SETUP_INSTANCE_ID(v);
    Pixel o;
    int type=(int)round(v.color.a*255);
    if(type==20 || type==21 || type==27) {
      float phase=hash(floor(unity_ObjectToWorld._m03_m23*8))*12;
      float stride=sin(_Beat*7.5+phase);
      if(type==21) {
        float limb=abs(v.vertex.x)>.191 && v.vertex.y>.85 ? v.vertex.y-1.42 : .88-v.vertex.y;
        v.vertex.z+=sign(v.vertex.x)*limb*stride*.36;
      }
      v.vertex.z+=abs(frac((_Beat+phase)*.054)*2-1)*9-4.5;
      if(type!=27) v.vertex.y+=.044*abs(stride);
    }
    if(type>=22 && type<=24) {
      float tick=fmod(_Beat+floor(abs(unity_ObjectToWorld._m23)/84)*3,16);
      int active=tick<7 ? 22 : tick<14 ? 24 : 23;
      if(type==active) {
        v.color.rgb=type==22 ? float3(1,.04,.11) : type==23 ? float3(1,.69,.04) : float3(.03,1,.71);
        v.color.a=15./255.;
      }
    }
    o.pos=UnityObjectToClipPos(v.vertex);
    o.w=mul(unity_ObjectToWorld,v.vertex).xyz;
    o.n=UnityObjectToWorldNormal(v.normal);
    o.tint=v.color;
    o.face=v.panel;
    o.local=v.vertex.xyz;
    return o;
   }
   float4 frag(Pixel i):SV_Target {
    float3 p=i.w, n=normalize(i.n), toEye=_WorldSpaceCameraPos-p;
    float d=max(.001,length(toEye));
    float3 V=toEye/d;
    int kind=(int)round(i.tint.a*255);
    float2 f=abs(n.y)>.65 ? i.local.xz : float2(abs(n.x)>.6 ? i.local.z : i.local.x,i.local.y);
    float3 pigment=paint(f*float2(.019,.012));
    float3 dry=paint(f.yx*float2(.048,.109));
    float brush=pigment.r-.5+.37*(dry.g-.5);
    float light=dot(n,float3(-.55,.74,-.38))+.26*brush;
    float key=.1+.29*step(-.27,light)+.39*step(.21,light)+.22*step(.67,light);
    float3 tint=i.tint.rgb;
    float3 sun=lerp(float3(.44,.43,.67),float3(1.12,.92,.78),key);
    float3 moon=lerp(float3(.16,.11,.29),float3(.31,.46,.74),key);
    float3 col=tint*lerp(sun,moon,_Night);
    float2 ext=max(.001,i.face.zw);
    float2 edge=min(i.face.xy,1-i.face.xy)*ext;
    float width=max(.006,min(fwidth(f.x),fwidth(f.y)));
    float distEdge=min(edge.x,edge.y);
    float stroke=1-smoothstep(.01,.04+width*1.35,distEdge+dry.g*.025);
    float seed=hash(floor(float2(dot(n,p)*9,ext.x*7)+.1));
    float3 accent=seed<.32 ? float3(1,.13,.31) : seed<.72 ? float3(.09,.79,1) : float3(.77,.34,1);
    if((kind<10 || kind==13) && abs(n.y)<.5) {
      bool curtain=kind>=3 && kind<=6;
      bool shop=p.y<4.8;
      float2 unit=float2(curtain ? 1.94 : kind==2 ? 2.59 : 3.29,kind==13 ? 3.5 : 3.74);
      float2 grid=i.face.xy*max(1,round(ext/unit));
      if(shop) grid.y=p.y/4.8;
      float2 aa=clamp(fwidth(grid)*.57,.002,.42);
      grid+=.019*(dry.rg-.5);
      float2 id=floor(grid),uv=frac(grid),gap=min(uv,1-uv);
      float2 border=curtain ? float2(.045,kind==4?.195:.072) : float2(kind==0?.24:.16,.17);
      if(shop) border=float2(.066,.09);
      if(kind==13) border=float2(.08,.24);
      float2 w=smoothstep(border-aa,border+aa,gap);
      float mask=w.x*w.y;
      float room=hash(id+seed*457);
      float floorKey=hash(float2(seed*137,id.y));
      float suite=hash(floor(id/float2(3,1))+seed*521);
      float warm=step(.62,seed*.59+.24*floorKey+.17*suite);
      float3 bulb=lerp(lerp(float3(.19,.67,1.35),float3(.71,.81,1.06),suite),
                       lerp(float3(1,.37,.23),float3(1.5,1.04,.62),room),warm);
      float lit=step(.874-.172*_Night,.45*room+.29*suite+.26*floorKey);
      if(shop) lit=.28+.51*suite;
      if(kind==13) lit=.7+.25*room;
      float blinds=step(.73,room)*step(1-uv.y,.11+suite*.59);
      float mullion=1-smoothstep(.01,.024+aa.x,abs(uv.x-.5));
      float sash=1-smoothstep(.012,.021+aa.y,abs(uv.y-.61));
      float shade=step(uv.y,.32)*step(.12,uv.x)*step(uv.x,.81)*step(.55,suite);
      float3 ray=reflect(-V,n);
      float3 mirror=lerp(float3(.041,.03,.128),atmosphere(ray),saturate(.37+ray.y*.57+brush*.38));
      float slash=step(.8,frac(f.x*.013+f.y*.009+brush*.17+seed));
      float3 glass=mirror*(.29+.19*room+.25*slash+.16*key);
      glass=lerp(glass,glass*float3(.52,.86,1.19),_Night*(1-warm));
      if (shop) {
        float shelf=step(.27,uv.y)*step(uv.y,.71)*step(.15,frac(uv.y*10));
        float goods=hash(floor(uv*float2(13,10))+id)*step(.21,frac(uv.x*13));
        lit*=1-shelf*(.78-.64*goods);
        lit+=.39*step(.77,uv.y)*step(uv.y,.82);
      }
      glass+=bulb*(.34+.66*_Night)*lit*(.36+.49*room+.26*uv.y)*(1-.41*shade-.44*blinds);
      glass+=accent*(.08+.11*slash)*_Night*step(.43,suite);
      if(kind==0 || kind==7) {
        float2 brick=f*float2(3.1,7);
        brick.x+=floor(brick.y)*.5;
        col*=.7+.45*hash(floor(brick));
        col+=.055*step(.91,max(frac(brick.x),frac(brick.y)))*(1-smoothstep(10,43,d));
      }
      col*=.77+.28*step(.12,gap.y);
      if(kind==2) col+=.105*step(gap.x,.05)*float3(1,.7,.5);
      float frame=(curtain && !shop ? 0 : max(sash,mullion))*(1-smoothstep(.035,.21,aa.x));
      float2 bevel=smoothstep(border-aa-.025,border+aa-.025,gap);
      col=lerp(col,ink(),bevel.x*bevel.y);
      col=lerp(col,lerp(glass,ink(),frame*.86),mask);
      float trim=(1-smoothstep(.07,.19+width,edge.x))*step(.62,seed);
      trim=max(trim,(1-smoothstep(.14,.26+width,edge.y))*step(.39,seed));
      col+=accent*_Night*(trim*.78+.09*exp(-distEdge*.7))*step(14,ext.y)*(1-smoothstep(.32,1.9,width));
      col+=float3(.24,.064,.073)*exp(-p.y*.044)*_Night;
    } else if(kind==11) {
      float2 street=abs(frac(p.xz/float2(172,84)+.5)-.5)*float2(172,84);
      float lane=min(street.x,street.y);
      float along=street.x<street.y?p.z:p.x;
      float curb=step(10.6,street.x)*step(6.7,street.y);
      float stripe=step(abs(lane-.23),.083)+step(abs(lane-4),.092)*step(.5,frac(along/7));
      float crosswalk=step(abs(street.x-13),1.59)*step(street.y,6.3)+step(abs(street.y-9),1.41)*step(street.x,10);
      col+=curb*(.157-.048*step(.94,max(frac(f.x*.54),frac(f.y*.54))));
      col+=float3(.82,.58,.26)*(stripe+crosswalk*step(.43,frac(lane)))*(.65+.32*dry.g);
      float pool=pow(saturate(.5+.5*cos(along*.235)),3);
      col+=_Night*float3(.61,.19,.1)*exp(-.029*(lane-9)*(lane-9))*pool;
      col+=lerp(float3(.47,.061,.12),float3(.02,.34,.67),pigment.r)*(_Rain+.26*_Night)*dry.g;
    } else if(kind==15) {
      col=tint*1.43;
    } else if(kind==16) {
      float ad=floor(hash(float2(round(dot(n,p)*2),floor(p.y-i.face.y*ext.y+.18))*.74)*7.99);
      ad=fmod(ad+3*step(.5,n.x),8);
      float2 coord=float2(fmod(ad,4),floor(ad/4))+.005+.99*i.face.xy;
      col=tex2D(_Posters,coord/float2(4,2)).rgb*(.92+.21*_Night);
    } else if(kind==14) {
      float2 flow=f*float2(.005,.038)+_Beat*float2(.002,.016);
      float wave=paint(flow).g;
      col+=lerp(_Horizon.rgb,float3(.04,.31,.5),wave)*(.32+.32*step(.55,wave));
      col+=float3(1,.66,.42)*smoothstep(.74,.8,wave)*(.3+.7*pigment.r);
    } else if(kind<11 && n.y>.5) {
      float2 seam=frac(f/2.64);
      col*=.89+.21*hash(floor(f/2.64));
      col*=1-.36*step(.979,max(seam.x,seam.y))*(1-smoothstep(60,115,d));
      col+=_Night*float3(.03,.059,.13);
    } else if(kind==17) {
      col+=tint*_Night*(.075+.12*key);
      if(tint.g>tint.r*1.1 && tint.g>tint.b*.69) {
        float3 leaves=paint((p.xy+p.z*float2(.47,.86))*.73);
        float crown=leaves.r+.58*leaves.g+.16*n.y;
        col+=step(.91,crown)*float3(.062,.12,.067)+step(1.12,crown)*float3(.14,.18,.055);
        col*=.69+.42*step(.56,crown);
        clip(crown+.41*abs(dot(V,n))-.41);
      }
      if(tint.r>.96 && tint.g<.3) col=tint*1.6;
    } else if(kind==25) {
      float2 deck=i.face.xy;
      float grid=step(.984,frac(deck.x*12))*step(.5,n.y);
      float slash=step(.64,frac(deck.x*22+deck.y*10))*step(deck.y,.055);
      col=lerp(float3(.07,.053,.139),float3(.136,.185,.362),deck.x);
      col+=float3(.61,.117,.17)*exp(-deck.y*16)+float3(.06,.43,.63)*exp(-edge.x*10);
      col*=1-.47*grid-.6*slash;
      col+=.095*(paint(f*2.3).g-.5);
    } else if(kind==26 || kind==27) {
      float q=length((i.face.xy-.5)*2);
      clip(.99-q);
      col=ink()*(.6+.52*q);
    } else if(kind==19) {
      col=lerp(float3(.04,.036,.13),float3(.92,.22,.19),step(.51,frac(f.x*1.4+f.y*.34)));
      col*=.73+.25*key;
    } else if(kind==20 || kind==21) {
      col=tint*(.47+.42*key);
    } else if(kind==18) {
      col=lerp(float3(.6,.25,.06),float3(1,.79,.24),step(.52,frac((f.x+f.y)*3)))*(.7+.3*key);
    }
    col*=1+brush*.47+(pigment.g-.5)*.24-.15*dry.b;
    col+=max(0,brush)*lerp(float3(.31,.091,.07),float3(.047,.113,.38),seed);
    if(kind<11 || kind==13 || kind==16) col=lerp(col,ink(),stroke*.82*(1-smoothstep(.23,1,width)));
    if (n.y>.99 && (kind==25 || kind==10)) {
      float2 delta=(p.xz-_PoseShadow.xz)*float2(1.13,2.16);
      float q=length(delta+float2(.09,.056))+(dry.g-.5)*.13;
      float shadow=(1-smoothstep(.29,.81,q))*(1-smoothstep(.08,.4,abs(p.y-_PoseShadow.y)));
      col=lerp(col,ink(),shadow*_PoseShadow.w*.81);
    }
    float haze=saturate(d/_Reach);
    float3 fog=atmosphere(-V);
    float canyon=exp(-max(0,p.y)*.016)*smoothstep(12,240,d)*_Night;
    fog=lerp(fog,float3(1,.42,.36),canyon*.8);
    col=lerp(col,fog,saturate(pow(haze,.93)*1.19+canyon*.27));
    return plate(col,d);
   }
   ENDCG
  }
 }
}