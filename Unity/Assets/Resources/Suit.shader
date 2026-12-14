Shader "Silk/Suit" {
 Properties { _Color ("Tint", Color) = (1,1,1,1) }
 SubShader {
  Pass {
   Cull Off
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "UnityCG.cginc"
   float4 _Color;
   struct Pixel { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 eye:TEXCOORD1; };
   Pixel vert(appdata_base v) {
    Pixel o; o.pos=UnityObjectToClipPos(v.vertex);
    o.n=UnityObjectToWorldNormal(v.normal);
    o.eye=WorldSpaceViewDir(v.vertex); return o;
   }
   float4 frag(Pixel i):SV_Target {
    float rim=pow(1-saturate(abs(dot(normalize(i.n),normalize(i.eye)))),3);
    return float4(_Color.rgb*(.85+.25*i.n.y)+float3(.3,.5,.9)*rim,1);
   }
   ENDCG
  }
 }
}
