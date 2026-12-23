/* skydome.ts: the sky every room stands under (round 7 audit, 2026-12-23).

   Before this the dome was a flat canvas gradient that reached its near white horizon colour fifteen degrees up, so
   almost every outdoor room stood in an empty white void, and turning round showed nothing at all. One shader now draws:
   a gradient that falls off like air does, clouds (each room gets its own weather from its colours: clear, fair, high
   cirrus or broken cover), the sun or moon at a believable size, stars, and along the horizon a hazy band of far
   buildings, or trees for the park and river rooms, with windows that light at night. It costs one draw call.
   ?sky=old brings the canvas back; the GLB export always uses the canvas, a shader cannot travel in a file. */
import * as T from 'three';

export const OLD_DOME = typeof document === 'undefined' || typeof document.createElementNS !== 'function' || (typeof location !== 'undefined' && /[?&](sky=old|export=)/.test(location.search));

/* rooms whose horizon is not a city: 0 nothing (sea, hills or a view the room builds itself), 2 a line of trees */
const BAND: Record<string, 0 | 2> = {
  rockaway: 0, weitsmanyard: 0, empirestate: 0, rock: 0, panorama: 0, sharks: 0, mlowintl: 0, boatgraveyard: 0, valencia: 0, belvedere: 0,
  cloisters: 2, wavehill: 2, snug: 2, greenwood: 2, lighthouse: 2, highbridge: 2, hamiltongrange: 2, boathouse: 2, halloffame: 2, unisphere: 2, cherryesplanade: 2, armstronggarden: 2, bowbridge: 2, delacorte: 2, ohel: 2,
};
export type DomeP = { top: number; horizon: number; ground: number; stars?: number; sun?: { az: number; el: number; color: number; size: number } };

export function makeDome(room: string, low: boolean) {
  let h = 7; for (const c of room) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const seed = (h % 997) / 7, kind = h % 4;
  const u = {
    uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uGround: { value: new T.Color() }, uSunC: { value: new T.Color() },
    uSun: { value: new T.Vector3(0, 1, 0) }, uSize: { value: 0.012 }, uNight: { value: 0 }, uDusk: { value: 0 }, uStars: { value: 0 }, uTime: { value: 0 }, uSeed: { value: seed },
    uCover: { value: [0.2, 0.34, 0.26, 0.46][kind] }, uCirrus: { value: kind === 2 ? 0.8 : 0.22 }, uBand: { value: BAND[room] ?? 1 },
  };
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: u, defines: { OCT: low ? 3 : 5 },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
uniform vec3 uTop,uHor,uGround,uSunC,uSun;uniform float uSize,uNight,uDusk,uStars,uTime,uSeed,uCover,uCirrus,uBand;varying vec3 vD;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<OCT;i++){a+=w*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;w*=.5;}return a;}
float cloud(vec2 p){vec2 q=vec2(n2(p*.9+7.),n2(p*.9+19.));return fbm(p+q*.7);}
/* one row of far buildings: the height of the roofline at this bearing, in radians */
float roof(float az,float n,float s,float lo,float hi){float c=floor(az*n),r=h1(c+s*13.7+uSeed),w=n2(vec2(az*2.1+s,uSeed));
  float t=h1(c*3.1+s);float step2=(fract(az*n)>.28&&fract(az*n)<.72)?1.:0.;return lo+(hi-lo)*(r*r*.55+w*w*.75)*(1.+.22*step2*step(.62,t));}
void main(){
  vec3 d=normalize(vD);float e=asin(clamp(d.y,-1.,1.));
  float t=1.-exp(-max(e,0.)*2.6);
  vec3 c=mix(uHor,uTop,t);
  float sd=max(dot(d,uSun),0.);
  float day=1.-uNight;
  c+=uSunC*(pow(sd,6.)*.10+pow(sd,48.)*.16)*(.35+.65*day)*(.6+uDusk);
  if(uStars>0.&&e>0.02){vec2 sp=vec2(atan(d.z,d.x)*60.,e*70.);vec2 ci=floor(sp);float r=h2(ci+3.);vec2 of=vec2(h2(ci+11.),h2(ci+23.))*.7+.15;
    float s=(1.-smoothstep(.0,.09,length(fract(sp)-of)))*step(1.-.16*uStars,r);c+=s*(.4+.6*h2(ci+5.))*smoothstep(.02,.3,e)*(.8+.2*sin(uTime*2.+r*90.));}
  float disc=uSize>.001?smoothstep(cos(uSize*1.15),cos(uSize),dot(d,uSun)):0.;
  c+=uSunC*disc*mix(3.2,1.1,uNight);
  if(d.y>.015){
    vec2 p=d.xz/(d.y+.16)*1.15+uSeed+vec2(uTime*.0035,uTime*.0012);
    float n=cloud(p),k=smoothstep(1.-uCover-.13,1.-uCover+.22,n+.18);
    float l=clamp((n-cloud(p+uSun.xz*.16))*3.+.55,0.,1.);
    float fade=smoothstep(.015,.16,d.y);
    vec3 lit=mix(mix(vec3(.96,.96,.97),uHor,.3),mix(uSunC,uHor,.45)*1.08,uDusk),shade=mix(mix(uTop,uHor,.62)*.9+.05,uTop*.75+uHor*.25,uDusk*.6);
    vec3 cc=mix(shade,lit,l);cc=mix(cc,uTop*1.6+uHor*.42+vec3(.012,.012,.016),uNight);
    cc+=uSunC*pow(sd,18.)*.35*(1.-k)*day;
    c=mix(c,cc,k*fade*mix(.92,.55,uNight));
    float ci2=fbm(vec2(p.x*.55+p.y*.2,p.y*2.6)*1.3+40.);c=mix(c,lit,smoothstep(.5,.86,ci2)*uCirrus*.5*fade*day);
  }
  if(uBand>.5&&e<.17){
    float az=atan(d.z,d.x);float px=fwidth(e)+1e-5;
    if(uBand<1.5){
      vec3 far=mix(uTop*.55,vec3(.16,.2,.26),.5);
      for(int i=0;i<3;i++){float f=float(i),n=mix(46.,26.,f/2.),r=roof(az+f*.37,n,f+1.,.006,mix(.115,.062,f/2.));
        float k=(1.-smoothstep(r-px,r+px,e))*step(-.02,e);vec3 b=mix(uHor,far,(.16+.13*f)*mix(1.,1.5,uNight));
        vec2 w=vec2(fract((az+f*.37)*n)*7.,e*420.);float on=step(.6,h2(floor(w)+floor((az+f*.37)*n)*17.+f))*step(.25,fract(w.x))*step(.35,fract(w.y));
        b+=vec3(1.,.72,.4)*on*max(uNight,uDusk*.35)*.5;b*=1.-.05*on*day;c=mix(c,b,k);}
    }else{
      vec3 far=mix(vec3(.13,.2,.12),uTop*.5,.35);
      for(int i=0;i<3;i++){float f=float(i),r=.052-.013*f+.02*n2(vec2(az*7.+f*9.,uSeed))+.011*n2(vec2(az*38.,f+uSeed))+.005*n2(vec2(az*120.,f));
        c=mix(c,mix(uHor,far,(.3+.2*f)*mix(1.,1.3,uNight)),(1.-smoothstep(r-px*1.5,r+px*1.5,e))*step(-.02,e));}
    }
  }
  vec3 g=mix(uGround,vec3(dot(uGround,vec3(.3,.5,.2))),.55);
  c=mix(c,mix(uHor*.8,g,(1.-smoothstep(-.3,0.,e))),(1.-smoothstep(-.012,.0,e)));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const set = (q: DomeP, night: number, dusk: number) => {
    u.uTop.value.set(q.top); u.uHor.value.set(q.horizon); u.uGround.value.set(q.ground);
    u.uNight.value = night; u.uDusk.value = dusk; u.uStars.value = Math.min(1, (q.stars ?? 0) / 700);
    const s = q.sun, az = s?.az ?? 2.3, el = Math.max(0.05, s?.el ?? 0.8);
    u.uSun.value.set(-Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    u.uSunC.value.set(s?.color ?? 0xfff2dc); if (!s) u.uSunC.value.multiplyScalar(0.35);
    u.uSize.value = s ? 0.014 + 0.012 * dusk + 0.008 * night : 0.0001;
  };
  return { material: m, set, tick: (t: number) => { u.uTime.value = t; } };
}
