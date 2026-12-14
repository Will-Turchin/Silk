Shader "Silk/Sky" {
 SubShader {
  Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
  Cull Off ZWrite Off
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "UnityCG.cginc"
   float4 _Horizon;
   float _Night;
   struct Pixel { float4 pos:SV_POSITION; float3 ray:TEXCOORD0; };
   Pixel vert(float4 vertex:POSITION) {
    Pixel o; o.pos=UnityObjectToClipPos(vertex); o.ray=vertex.xyz; return o;
   }
   float4 frag(Pixel i):SV_Target {
    float3 d=normalize(i.ray);
    float3 sky=lerp(_Horizon.rgb,lerp(float3(.17,.46,.78),float3(.012,.022,.094),_Night),smoothstep(0,.65,d.y));
    float r=length(d-normalize(float3(.41,.34,1)));
    sky+=float3(.84,.88,1)*(.18*exp(-r*9)+1-smoothstep(.027,.029,r));
    return float4(sky,1);
   }
   ENDCG
  }
 }
}
