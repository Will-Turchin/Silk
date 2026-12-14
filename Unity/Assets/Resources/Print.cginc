#ifndef SILK_PRINT
#define SILK_PRINT
sampler2D _Pigment;
float4 _Horizon, _Zenith, _Flare;
float _Night, _Rain, _Reach, _Beat, _Rush;
float hash(float2 p) {
    float3 q=frac(p.xyx*.1031);
    q+=dot(q,q.yzx+33.33);
    return frac((q.x+q.y)*q.z);
}
float3 paint(float2 uv) { return tex2D(_Pigment,uv).rgb; }
float3 ink() { return float3(.028,.018,.085); }
float dotScreen(float2 px,float radius) {
    float2 p=float2(.866*px.x+.5*px.y,.866*px.y-.5*px.x);
    return 1-smoothstep(radius-.072,radius+.072,length(frac(p)-.5));
}
float3 atmosphere(float3 dir) {
    float a=pow(saturate(dot(dir,normalize(float3(-.32,.06,1)))),6);
    float b=pow(saturate(dot(dir,normalize(float3(.32,.03,-1)))),8);
    return lerp(_Horizon.rgb,_Flare.rgb,saturate(.7*a+.92*b));
}
// Preserve logarithmic eye distance through the color pass for the contour pen.
float4 plate(float3 col,float d) {
    return float4(max(col,0),log2(1+d)/12);
}
#endif