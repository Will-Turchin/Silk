Shader "Silk/Sky" {
 SubShader {
  Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
  Cull Off ZWrite Off
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma target 3.0
   #include "UnityCG.cginc"
   #include "Print.cginc"
   struct Pixel { float4 pos:SV_POSITION; float3 ray:TEXCOORD0; };
   Pixel vert(float4 vertex:POSITION) {
    Pixel o; o.pos=UnityObjectToClipPos(vertex); o.ray=vertex.xyz; return o;
   }
   float4 frag(Pixel i):SV_Target {
    float3 d=normalize(i.ray);
    float elevation=max(0,d.y);
    float2 coord=d.xz/(.22+elevation)*.49;
    float3 wet=paint(coord*.57);
    float3 brush=paint(coord*float2(.58,1.13)+wet.r*.066);
    float3 sky=lerp(atmosphere(d),_Zenith.rgb,smoothstep(-.01,.66,elevation+wet.r*.12-.034));
    float wash=.69*wet.r+.31*brush.r;
    float plume=smoothstep(.41,.69,wash)+.3*step(.59,wash);
    float rim=smoothstep(.57,.62,wash)-smoothstep(.62,.655,wash);
    float falloff=smoothstep(0,.15,elevation)*(1-smoothstep(.34,.92,elevation));
    sky+=falloff*(plume*lerp(float3(.34,.24,.24),float3(.17,.073,.21),_Night)
       +rim*float3(.063,.062,.095)+(brush.g-.5)*.127-brush.b*.052);
    float2 grid=coord*168;
    sky+=step(.982,hash(floor(grid)))*(1-smoothstep(.02,.19,length(frac(grid)-.5)))*_Night*falloff;
    float radius=length(d-normalize(float3(.39,.31,1)));
    float3 light=lerp(float3(1,.77,.36),float3(.61,.87,1),_Night);
    sky+=light*(.38*exp(-radius*10)+.12*exp(-radius*34));
    sky+=light*(1-smoothstep(.057,.059,radius+.003*brush.g))*(1.12-.27*plume);
    return float4(sky,1);
   }
   ENDCG
  }
 }
}