Shader "Silk/Suit" {
 Properties {
    _Color ("Ink", Color) = (1,1,1,1)
    _MainTex ("Screen print", 2D) = "white" {}
    _Thread ("Strand", Float) = 0
 }
 SubShader {
  Pass {
   Cull Off
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma target 3.0
   #include "UnityCG.cginc"
   #include "Print.cginc"
   float4 _Color;
   float _Thread;
   sampler2D _MainTex;
   struct Pixel { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 eye:TEXCOORD1; float2 uv:TEXCOORD2; };
   Pixel vert(appdata_base v) {
    Pixel o; o.pos=UnityObjectToClipPos(v.vertex);
    o.n=UnityObjectToWorldNormal(v.normal);
    o.eye=WorldSpaceViewDir(v.vertex); o.uv=v.texcoord.xy;
    return o;
   }
   float4 frag(Pixel i):SV_Target {
    float d=length(i.eye);
    if (_Thread>.5) {
       float x=abs(i.uv.y-.5)*2;
       float3 c=lerp(float3(1.26,1.29,1.41),float3(.15,.73,1),step(.44,x));
       return plate(lerp(c,ink(),smoothstep(.71,.93,x)),d);
    }
    float3 n=normalize(mul((float3x3)UNITY_MATRIX_V,i.n));
    float3 albedo=tex2D(_MainTex,i.uv).rgb*_Color.rgb;
    float3 dry=paint(i.uv*float2(2.6,3.2));
    float facing=abs(dot(normalize(i.n),normalize(i.eye)));
    float key=dot(n,float3(-.54,.74,.31))+.18*(dry.g-.5);
    float band=.19+.33*step(-.14,key)+.35*step(.31,key)+.26*step(.76,key);
    float dots=dotScreen(i.pos.xy/clamp(_ScreenParams.y/167,4.3,12),.37-.24*band);
    float3 col=albedo*max(band,.65*step(.51,albedo.r))+float3(.008,.016,.067)*band;
    col+=float3(.063,.105,.24)*step(.76,key)*(.44+.56*dry.r);
    col*=.92+.22*dry.g-.42*dots-.17*dry.b;
    float rim=1-facing+(dry.r-.5)*.098;
    float3 edge=lerp(float3(.1,.72,1.4),float3(1.51,.075,.22),smoothstep(-.44,.17,n.x));
    col+=edge*(.18*step(.47,rim)+.84*smoothstep(.71,.79,rim))*(1-dots*.62);
    col=lerp(col,ink(),smoothstep(.91,.966,rim));
    if(albedo.g>.47) col=albedo*(1.23-.22*dots);
    return plate(col,d);
   }
   ENDCG
  }
 }
}