Shader "Silk/Press" {
 Properties {
  _MainTex ("Source", 2D) = "white" {}
  _Glow ("Bleed", 2D) = "black" {}
 }
 SubShader {
  Cull Off ZWrite Off ZTest Always
  CGINCLUDE
  #include "UnityCG.cginc"
  #include "Print.cginc"
  sampler2D _MainTex, _Glow;
  float4 _MainTex_TexelSize;
  float3 bright(float2 uv) {
    float3 c=tex2D(_MainTex,uv).rgb;
    return c*smoothstep(.69,1.21,max(c.r,max(c.g,c.b)));
  }
  ENDCG
  Pass {
   CGPROGRAM
   #pragma vertex vert_img
   #pragma fragment glow
   float4 glow(v2f_img i):SV_Target {
    float2 p=abs(_MainTex_TexelSize.xy)*1.4;
    return float4((bright(i.uv+p)+bright(i.uv-p)+bright(i.uv+p*float2(1,-1))+bright(i.uv+p*float2(-1,1)))*.25,1);
   }
   ENDCG
  }
  Pass {
   CGPROGRAM
   #pragma vertex vert_img
   #pragma fragment blur
   float4 blur(v2f_img i):SV_Target {
    float3 c=0;
    for(int x=-2;x<=2;x++) for(int y=-2;y<=2;y++)
        c+=tex2D(_MainTex,i.uv+float2(x,y)*_MainTex_TexelSize.xy*1.41).rgb*(3-abs(x))*(3-abs(y));
    return float4(c/81,1);
   }
   ENDCG
  }
  Pass {
   CGPROGRAM
   #pragma vertex vert_img
   #pragma fragment finish
   #pragma target 3.0
   float4 finish(v2f_img i):SV_Target {
    float2 uv=i.uv, center=uv-.5, px=i.pos.xy;
    float2 stepUV=abs(_MainTex_TexelSize.xy);
    float scale=clamp(_ScreenParams.y/900,.88,2.2);
    float2 paper=px/scale;
    float3 tooth=paint(paper/619);
    float grain=hash(floor(px));
    float radius=dot(center,center);
    float2 slip=float2(1,-.39)*stepUV*scale*(.12+radius*3.93+_Rush*radius*5);
    float4 source=tex2D(_MainTex,uv);
    float3 col=float3(tex2D(_MainTex,uv+slip).r,source.g,tex2D(_MainTex,uv-slip).b);
    float2 pen=stepUV*scale*(.82+.79*tooth.g+.24*grain);
    float4 left=tex2D(_MainTex,uv-float2(pen.x,0));
    float4 right=tex2D(_MainTex,uv+float2(pen.x,0));
    float4 up=tex2D(_MainTex,uv+float2(0,pen.y));
    float4 down=tex2D(_MainTex,uv-float2(0,pen.y));
    float jump=max(max(left.a,right.a),max(up.a,down.a))-source.a;
    float depthLine=smoothstep(.003,.031,jump)*(1-.93*smoothstep(.60,.90,source.a));
    float lum=dot(col,float3(.26,.61,.13));
    float3 change=abs(right.rgb-left.rgb)+abs(up.rgb-down.rgb);
    float etch=smoothstep(.23,.76,dot(change,float3(.26,.61,.13)));
    float dark=1-smoothstep(.22,.64,lum);
    float dotInk=dotScreen(paper/5.45,.04+.277*dark);
    float2 crossUV=(float2(paper.x+.75*paper.y,paper.y-.86*paper.x)+tooth.r*3)/7.75;
    float2 hatch=1-smoothstep(.02,.18,abs(frac(crossUV)-.5));
    float shade=1-smoothstep(.12,.305,lum);
    float hatchInk=(hatch.x+shade*hatch.y)*smoothstep(.39,.68,tooth.r);
    col=lerp(lum.xxx,col,1.11);
    col*=1-.195*dotInk*dark-.157*shade*hatchInk;
    col+=float3(.018,.012,.044)*dark*(1-dotInk);
    col=lerp(col,ink(),max(depthLine*.91,etch*.39)*(1-smoothstep(.41,.92,lum)));
    col+=tex2D(_Glow,uv).rgb*.34;
    col*=1.058-.51*radius;
    if(_Rush>.01) {
      float a=atan2(center.y,center.x+.00001)*69;
      float ray=hash(float2(floor(a),_Beat));
      float stroke=(1-smoothstep(.016,.13,abs(frac(a)-.5)))*step(.78,ray)*smoothstep(.074,.37,radius);
      col+=stroke*lerp(float3(.13,.61,1),float3(1,.18,.29),step(.92,ray))*_Rush;
    }
    if(_Rain>.5) {
      float2 q=float2(paper.x+paper.y*.18,paper.y*.071+_Beat*65)*.36;
      col+=.32*step(.957,hash(floor(q)))*(1-frac(q.y))*step(.59,frac(q.x));
    }
    return float4(col+(grain-.5)*.037+(tooth.g-.5)*.036,1);
   }
   ENDCG
  }
 }
}