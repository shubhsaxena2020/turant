// Coordinates follow the curved front surface authored in Blender.
export const screenShader = `
varying vec2 panelUv;
uniform float uTime, uOld, uNew, uMix, uGlow, uCover, uSpeech, uThink;
float segment(vec2 p, vec2 a, vec2 b, float r){
  vec2 ab=b-a;
  return 1.-smoothstep(r-.006,r+.006,length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.)));
}
vec3 displayMode(float mode, vec2 uv) {
  vec2 p=(uv-.5)*vec2(1.6,1.);
  float intensity=0.;
  vec3 hue=vec3(.72,.51,1.);
  if (uCover>.5) {
    // The two lilac shutters slide over the eye positions on password focus.
    vec2 shutter=abs(vec2(abs(p.x)-.29,p.y));
    intensity=(1.-smoothstep(.14,.15,shutter.x))*(1.-smoothstep(.085,.10,shutter.y))*(.5+.35*cos(p.y*90.));
  }else if(uThink>.5){
    intensity=exp(-abs(p.y-sin(uTime*2.4)*.22)*46.)*step(abs(p.x),.48);
  }else if(mode<.5 && uSpeech<.5){
    // Two soft capsule eyes are made from the individual emitters below.
    vec2 q=vec2(abs(p.x)-.31,p.y-.035);
    float blink=smoothstep(.0,.12,abs(mod(uTime+2.,4.8)-2.9));
    q.y/=mix(.12,1.,blink);
    q.x-=.026*sin(uTime*.86);
    float pulse=.008*sin(uTime*2.);
    intensity=segment(q,vec2(0.,-.064),vec2(0.,.084+pulse),.067);
  }else if(mode<1.5 || uSpeech>.5){
    hue=vec3(.28,.97,.80);
    float bar=floor(p.x*22.+.5);
    float amp=.035+.15*abs(sin(bar*1.35+uTime*2.1))*exp(-abs(bar)*.09);
    intensity=(1.-smoothstep(.012,.022,abs(p.x-bar/22.)))*(1.-smoothstep(amp,amp+.013,abs(p.y)))*step(abs(bar),10.);
  }else if(mode<2.5){
    hue=vec3(.64,.87,1.);
    intensity=max(segment(p,vec2(-.17,.0),vec2(-.045,-.11),.035),segment(p,vec2(-.045,-.11),vec2(.20,.14),.035));
    intensity+=.48*exp(-abs(p.y-sin(uTime*1.6)*.20)*90.)*step(abs(p.x),.45);
  }else{
    hue=vec3(1.,.27,.08);
    vec2 q=vec2(abs(p.x)-.28,p.y);
    intensity=max(segment(q,vec2(-.074,-.045),vec2(0,.06),.035),segment(q,vec2(0,.06),vec2(.074,-.045),.035));
  }
  vec2 pixel=fract(uv*vec2(154.,94.))-.5;
  float diode=1.-smoothstep(.27,.52,length(pixel));
  float grid=.025*diode*(1.-smoothstep(.30,.53,length(p)));
  return hue*(grid+intensity*(.45+.85*diode)*uGlow);
}
vec3 panelLight(){
  float field=panelUv.y+.018*sin(panelUv.x*91.)+.017*sin(panelUv.y*145.+panelUv.x*17.);
  float sweep=mix(-.09,1.09,uMix);
  float mask=1.-smoothstep(sweep-.014,sweep+.014,field);
  return mix(displayMode(uOld,panelUv),displayMode(uNew,panelUv),mask)+
     vec3(.65,.30,.18)*exp(-abs(field-sweep)*95.)*step(.001,uMix)*step(uMix,.999);
}`
