Shader "Silk/City" {
 SubShader {
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma target 3.0
   #include "UnityCG.cginc"
   float4 _Horizon;
   float _Night, _Rain, _Reach;
   struct Vertex { float4 vertex:POSITION; float3 normal:NORMAL; float4 color:COLOR; };
   struct Pixel { float4 pos:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float4 tint:COLOR; };
   Pixel vert(Vertex v) {
    Pixel o;
    o.pos=UnityObjectToClipPos(v.vertex);
    o.w=mul(unity_ObjectToWorld,v.vertex).xyz;
    o.n=UnityObjectToWorldNormal(v.normal);
    o.tint=v.color;
    return o;
   }
   float hash(float2 p) {
    float3 q=frac(p.xyx*.1031);
    q+=dot(q,q.yzx+33.33);
    return frac((q.x+q.y)*q.z);
   }
   float4 frag(Pixel i):SV_Target {
    float3 p=i.w, n=i.n, eye=_WorldSpaceCameraPos-p;
    float dist=length(eye);
    float type=round(i.tint.a*255);
    float sun=saturate(dot(n,float3(.6,.72,-.35)));
    float3 tint=i.tint.rgb;
    float3 col=tint*(.46+.54*sun)*lerp(float3(1,1,1),float3(.23,.27,.44),_Night);
    float2 f=abs(n.x)>.5?p.zy:p.xy;
    if(abs(n.y)<.5 && (type<10 || type==13)) {
     float glass=step(3,type)*step(type,6);
     float2 grid=f/float2(lerp(3.15,2.3,glass),type==13?3.5:3.75);
     float2 pane=abs(frac(grid)-.5);
     float2 aa=max(fwidth(grid),.001);
     float2 frame=1-smoothstep(float2(.31,.34)+glass*.11-aa*.5,float2(.31,.34)+glass*.11+aa*.5,pane);
     float room=hash(floor(grid)+floor(dot(n,p)*7));
     float3 light=lerp(float3(.49,.79,1),float3(1,.68,.34),step(.45,hash(floor(grid*.34))));
     float3 reflection=lerp(float3(.08,.15,.22),_Horizon.rgb,saturate(.55-eye.y/dist));
     float3 window=reflection*(.32+.31*room)+light*step(type==13?.08:.92-.26*_Night,room)*(.48+room*.54)*(.29+.71*_Night);
     window*=.7+.3*frac(grid.y);
     col=lerp(col,window,frame.x*frame.y);
     col*=1-.27*step(.965,frac(grid.y));
     if(p.y<5) col+=float3(.73,.37,.15)*frame.x*frame.y*_Night;
    } else if(type==11) {
     float2 street=abs(frac(p.xz/float2(172,84)+.5)-.5)*float2(172,84);
     float lane=min(street.x,street.y);
     float stripe=step(lane,.19)+step(abs(lane-4),.09)*step(.5,frac((p.x+p.z)/7));
     col+=float3(.73,.54,.27)*stripe;
     col+=float3(.41,.21,.09)*_Night*exp(-.018*(lane-10)*(lane-10))*pow(.5+.5*cos((p.x+p.z)*.31),4);
     col+=_Rain*.12*hash(floor(p.xz*4));
    } else if(type==15) {
     col=tint;
    } else if(type==16) {
     float2 uv=frac(p.xy/18);
     float stripe=step(.62,frac(uv.y*6+uv.x+_Time.y*.25));
     col=tint*(.54+.46*stripe)+.35*step(.41,uv.y)*step(uv.y,.57);
    } else if(type==14) {
     col+=_Horizon.rgb*(.22+.1*sin(p.z*3+sin(p.x+_Time.y)));
    } else if(type==10 && n.y>.5) {
     col+=.04*step(.94,frac(p.z*1.25));
    }
    float mist=smoothstep(0,1,dist/_Reach);
    return float4(lerp(col,_Horizon.rgb,mist),1);
   }
   ENDCG
  }
 }
}
