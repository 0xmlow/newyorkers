/* fx.ts: the frame, from linear light to the screen (rebuilt 2026-12-23, round 7).

   One HDR pipeline for every room, in place of the stock composer chain (GTAO, UnrealBloom, SMAA, Output, grade):

     1 scene      half float colour + float depth, projection jittered by a sub pixel (Halton 2,3, eight steps)
     2 surfaces   normal, roughness, metalness and motion of every opaque object, half resolution. Leaves and fences keep
                  their cut outs here (the old pass drew their cards as solid squares, the dark smudges round every tree),
                  and wind, instancing and skinning move this pass exactly as they move the picture
     3 light      half resolution: ground truth ambient occlusion, contact shadows marched toward the sun, and
                  reflections traced through the picture itself on anything smooth, over the room probe (look.ts)
     4 compose    occlusion, contact, reflections and air (haze by distance and height, warmed toward the sun)
     5 TAA        reprojected history, clipped to the neighbourhood in YCoCg, so edges, noise and fine texture settle
     6 motion     blur along true per object and camera velocity, a fifth of a frame's shutter, off for reduced motion
     7 bloom      a five step pyramid, weighted against fireflies, mixed in rather than added
     8 lens       slow eye adaptation, filmic curve that keeps hue (Evil Eye Blue stays blue), grade, sharpen, grain

   Tiers: 'high' runs all of it and steps itself down when a frame is over budget (see step()); 'lite' is the phone:
   scene with hardware multisampling, bloom and lens only. A headset draws straight to the screen.
   ?fx=off turns it off; ?fx=ao|ssr|normal|velocity|contact shows one buffer; ?nomb, ?nossr, ?notaa drop one part. */
import * as T from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { LOOK } from './look';
import { ART } from './art';
import { ROAD_GLSL } from './wear';

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
type U = Record<string, T.IUniform>;
const pass = (fragmentShader: string, uniforms: U, defines: Record<string, number | string> = {}) =>
  new T.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
const target = (w: number, h: number, o: T.RenderTargetOptions = {}) =>
  new T.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o });

/* view space position from depth, and interleaved noise that moves with the frame so TAA can average it away */
/* one pixel that is not a number is enough to turn a whole picture black: the bloom spreads it and the eye remembers it. Every way in is shut. Tested on the bits,
   because a compiler may assume that such numbers do not exist. */
const BAD = `bool bad(vec3 c){return any(equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u)));}`;
const COMMON = `${BAD}
uniform sampler2D tDepth;uniform mat4 uProj,uInvProj;uniform vec2 uRes;uniform float uFrame;varying vec2 vUv;
vec3 viewPos(vec2 uv,float d){vec4 p=uInvProj*vec4(vec3(uv,d)*2.-1.,1.);return p.xyz/p.w;}
/* the surface buffer keeps x and y of the normal, and the sign of z in alpha: at the edge of a wide lens a visible face can lean away */
vec3 sn(vec4 g){return normalize(vec3(g.xy,(g.a<0.?-1.:1.)*sqrt(max(0.,1.-dot(g.xy,g.xy)))));}
/* always the centre of a real depth texel: a half size pixel's own centre falls on the seam between four, and rounding there drew stripes on walls */
vec2 texel(vec2 uv){return (floor(uv*uRes)+.5)/uRes;}
vec3 viewAt(vec2 uv){uv=texel(uv);return viewPos(uv,texture2D(tDepth,uv).r);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 geoNormal(vec3 P,vec2 uv){vec2 e=1./uRes;vec3 r=viewAt(uv+vec2(e.x,0.))-P,l=P-viewAt(uv-vec2(e.x,0.)),u=viewAt(uv+vec2(0.,e.y))-P,d=P-viewAt(uv-vec2(0.,e.y));
  return normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));}
`;

const LIGHT = `${COMMON}
uniform sampler2D tSurf;uniform vec3 uSunV;uniform vec3 uUpV;uniform float uContact,uRadius;
#define PI 3.14159265
void main(){
  vec2 c0=(floor(gl_FragCoord.xy)*2.+.5)/uRes;float d=texture2D(tDepth,c0).r;if(d>=1.){gl_FragColor=vec4(1.);return;}
  vec3 P=viewPos(c0,d);vec4 g=texture2D(tSurf,vUv);vec3 N=abs(g.a)>.5?sn(g):geoNormal(P,c0);
  vec3 V=normalize(-P);vec2 px=gl_FragCoord.xy+5.588238*uFrame;float n1=ign(px),n2=ign(px.yx+17.);
  /* a sign hung a metre under a ceiling does not smudge the ceiling: overhead, only what touches it counts */
  float vis=0.,over=mix(1.,.4,smoothstep(.6,.9,-dot(N,uUpV))),reach=uRadius*over;vec2 rad=vec2(uProj[0][0],uProj[1][1])*.5*reach/max(.5,-P.z);rad=min(rad,vec2(.22,.3));
  for(int s=0;s<SLICES;s++){
    float phi=(float(s)+n1)*PI/float(SLICES);vec2 om=vec2(cos(phi),sin(phi));vec3 D=vec3(om,0.),oD=D-dot(D,V)*V,ax=normalize(cross(D,V)),pN=N-ax*dot(N,ax);
    float pl=max(length(pN),1e-4),cN=clamp(dot(pN,V)/pl,0.,1.),n=sign(dot(oD,pN))*acos(cN);
    for(int k=0;k<2;k++){float sd=k==0?-1.:1.,low=cos(n+sd*PI*.5),hc=low;
      for(int i=0;i<STEPS;i++){float t=(float(i)+n2)/float(STEPS);t=t*t+.004;vec2 q=c0+sd*om*t*rad;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)break;
        vec3 S=viewAt(q)-P;float len=length(S)+1e-4;hc=max(hc,mix(low,dot(S/len,V),clamp(1.6-1.6*len/reach,0.,1.)));}
      float h=n+clamp(sd*acos(clamp(hc,-1.,1.))-n,-PI*.5,PI*.5);vis+=pl*(cN+2.*h*sin(n)-cos(2.*h-n))*.25;}
  }
  vis=clamp(vis/float(SLICES),0.,1.);
  /* contact shadows: the last half metre the shadow map is too coarse to see */
  float sh=0.;
  if(uContact>0.&&dot(N,uSunV)>.05){float L=.45+.012*-P.z;vec3 O=P+N*(.012-.0016*P.z);
    for(int i=0;i<10;i++){float t=(float(i)+n2)/10.;vec3 S=O+uSunV*L*t;vec4 c=uProj*vec4(S,1.);vec2 q=c.xy/c.w*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)break;
      float dz=viewAt(q).z-S.z;if(dz>.01-.0012*S.z&&dz<.35){sh=1.-t*.7;break;}}
    sh*=smoothstep(.05,.3,dot(N,uSunV))*(1.-smoothstep(25.,45.,-P.z));}
  gl_FragColor=vec4(vis,1.-sh*uContact,-P.z*.001,1.);
}`;

/* one depth aware blur over the 4x4 noise tile */
const BLUR = `uniform sampler2D tIn;uniform vec2 uRes;varying vec2 vUv;
void main(){vec4 c=texture2D(tIn,vUv);vec3 a=vec3(0.);for(int x=-2;x<=1;x++)for(int y=-2;y<=1;y++){vec4 s=texture2D(tIn,vUv+(vec2(x,y)+.5)/uRes);float w=exp(-abs(s.b-c.b)/(c.b*.025+.00004));a+=vec3(s.rg,1.)*w;}
gl_FragColor=vec4(a.xy/max(a.z,1e-4),c.b,1.);}`;

const SSR = `${COMMON}
uniform sampler2D tSurf,tColor;
void main(){
  gl_FragColor=vec4(0.);vec4 g=texture2D(tSurf,vUv);vec2 c0=(floor(gl_FragCoord.xy)*2.+.5)/uRes;float d=texture2D(tDepth,c0).r;if(d>=1.||abs(g.a)<.5||g.z>15.)return;
  float rough=fract(g.z);if(rough>.52)return;
  vec3 P=viewPos(c0,d),N=sn(g),I=normalize(P);
  float n=ign(gl_FragCoord.xy+5.588238*uFrame),n2=ign(gl_FragCoord.yx+31.+3.1*uFrame);
  float a=rough*rough*.55;vec3 R=normalize(reflect(I,N)+a*vec3(n-.5,n2-.5,fract(n+n2)-.5));if(dot(R,N)<.02)return;
  vec3 O=P+N*(.02-.002*P.z);float t=0.,st=.12+.01*-P.z,pt=0.;vec2 hit=vec2(-1.);
  for(int i=0;i<RAYS;i++){pt=t;t+=st*(i==0?.35+n:1.);st*=1.19;vec3 S=O+R*t;if(S.z>-.3)break;vec4 c=uProj*vec4(S,1.);vec2 q=c.xy/c.w*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)break;
    float dz=viewAt(q).z-S.z;
    if(dz>0.&&dz<st*1.6+.12){float lo=pt,hi=t;for(int k=0;k<5;k++){float m=(lo+hi)*.5;vec3 M=O+R*m;vec4 e=uProj*vec4(M,1.);vec2 w=e.xy/e.w*.5+.5;if(viewAt(w).z-M.z>0.)hi=m;else lo=m;q=w;}
      if(texture2D(tDepth,q).r<1.&&abs(viewAt(q).z-(O+R*hi).z)<.25+.02*-P.z){hit=q;t=hi;}break;}}
  if(hit.x<0.)return;
  vec2 e=smoothstep(vec2(0.),vec2(.12,.1),hit)*smoothstep(vec2(0.),vec2(.12,.1),1.-hit);
  vec3 c=min(texture2D(tColor,hit).rgb,vec3(6.));
  float k=e.x*e.y*(1.-smoothstep(.34,.52,rough))*(1.-smoothstep(.55,.95,R.z));gl_FragColor=vec4(c*k,k);/* premultiplied: the blur and the divide in compose expect it, or a weak hit counts in full */
}`;

const COMPOSE = `${COMMON}
uniform sampler2D tColor,tLight,tSsr,tSurf;uniform vec2 uHalf;uniform mat4 uCamWorld;uniform vec3 uFog,uSunC,uSunW;uniform float uAir,uSsrOn,uAo;uniform int uDebug;
void main(){
  vec4 src=texture2D(tColor,vUv);if(bad(src.rgb)){src=vec4(0.);float sw=0.;for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)*2.-1.)*2./uRes;vec3 s=texture2D(tColor,vUv+o).rgb;if(!bad(s)){src.rgb+=s;sw+=1.;}}src.rgb/=max(sw,1.);}vec3 c=min(src.rgb,vec3(40.));float d=texture2D(tDepth,vUv).r;
  if(d>=1.){gl_FragColor=vec4(c,1.);if(uDebug>0)gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec3 P=viewPos(vUv,d);
  /* bring the half size light up to full size along edges, not across them */
  vec2 h=vUv*uHalf-.5,f=fract(h),b=(floor(h)+.5)/uHalf;vec3 s=vec3(0.);float z=-P.z*.001;
  for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec4 l=texture2D(tLight,b+o/uHalf);vec2 m=mix(1.-f,f,o);float w=(m.x*m.y+.002)*exp(-abs(l.b-z)/(z*.03+.00004))+1e-5;s+=vec3(l.rg,1.)*w;}
  float ao=pow(s.x/s.z,uAo),ct=s.y/s.z;
  float lum=dot(c,vec3(.2126,.7152,.0722));
  /* light bounces out of a corner in the corner's own colour; things that shine are not darkened */
  vec3 al=clamp(c/max(lum,.02)*.5,0.,1.),occ=mix(vec3(ao),max(vec3(ao),1.-(1.-ao)*(1.-al*.45)),1.);occ=mix(occ,vec3(1.),smoothstep(1.2,4.,lum));
  vec4 g=texture2D(tSurf,vUv);if(g.z>15.){occ=vec3(1.);ct=1.;}/* a picture is not a wall: no corner shading on the art */
  c*=occ*mix(1.,ct,.55);
  vec4 r=vec4(0.);
  if(uSsrOn>.5&&abs(g.a)>.5){float rough=fract(g.z),metal=floor(g.z)*.1;vec2 e=(1.+rough*7.)/uHalf;r=texture2D(tSsr,vUv)*2.;r+=texture2D(tSsr,vUv+vec2(e.x,e.y*.5))+texture2D(tSsr,vUv+vec2(-e.x*.5,e.y))+texture2D(tSsr,vUv-vec2(e.x,e.y*.5))+texture2D(tSsr,vUv+vec2(e.x*.5,-e.y));
    r/=6.;vec3 N=sn(g);float nv=clamp(dot(N,normalize(-P)),0.,1.);vec3 f0=mix(vec3(.045),clamp(al*1.5,.2,.95),metal);
    vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);c=mix(c,r.rgb/max(r.a,.001)*mix(vec3(1.),f0/max(max(f0.r,f0.g),f0.b),metal),clamp(F*r.a*1.15,0.,.92)*occ);}
  /* air: thicker low down and far off, warm toward the sun */
  if(uAir>0.){vec3 W=(uCamWorld*vec4(P,1.)).xyz,C=uCamWorld[3].xyz,rd=normalize(W-C);float dist=length(W-C);float am=1.-exp(-max(0.,dist-18.)*uAir*exp(-max(0.,W.y*.5+C.y*.5)*.012));
    float sd=max(dot(rd,uSunW),0.);c=mix(c,uFog+uSunC*(pow(sd,8.)*.22+pow(sd,64.)*.3),am*.62);}
  if(bad(c))c=min(src.rgb,vec3(40.));
  gl_FragColor=vec4(max(c,0.),1.);
  if(uDebug==1)gl_FragColor=vec4(vec3(ao),1.);if(uDebug==2)gl_FragColor=vec4(r.rgb,1.);if(uDebug==3)gl_FragColor=vec4(g.xyz*.5+.5,1.);if(uDebug==4)gl_FragColor=vec4(vec3(ct),1.);
}`;

/* true screen motion: the moving object's own if one is here, otherwise the camera's, worked out from depth */
const MOTION = `uniform sampler2D tVel;uniform mat4 uReproj;
vec2 motionAt(vec2 uv,float d){vec4 v=texture2D(tVel,uv);if(v.z>.5)return v.xy;vec4 p=uReproj*vec4(vec3(uv,d)*2.-1.,1.);if(p.w<1e-6)return vec2(2.);/* it was behind the last camera: no history, no blur */return uv-(p.xy/p.w*.5+.5);}
`;
const TAA = `uniform sampler2D tColor,tHist,tDepth;uniform vec2 uRes,uNF;uniform float uReset;varying vec2 vUv;${BAD}${MOTION}
float lin(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
vec3 toY(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 toR(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 un(vec3 c){return c/max(1e-3,1.-max(c.r,max(c.g,c.b)));}
vec3 hist(vec2 uv){vec2 p=uv*uRes,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,a=(c-1.)/uRes,b=(c+2.)/uRes,m=(c+w2/w12)/uRes;
  vec4 r=vec4(texture2D(tHist,vec2(m.x,a.y)).rgb,1.)*w12.x*w0.y+vec4(texture2D(tHist,vec2(a.x,m.y)).rgb,1.)*w0.x*w12.y+vec4(texture2D(tHist,m).rgb,1.)*w12.x*w12.y+vec4(texture2D(tHist,vec2(b.x,m.y)).rgb,1.)*w3.x*w12.y+vec4(texture2D(tHist,vec2(m.x,b.y)).rgb,1.)*w12.x*w3.y;return max(r.rgb/r.a,0.);}
void main(){
  vec2 e=1./uRes;vec3 c=texture2D(tColor,vUv).rgb;if(bad(c))c=vec3(0.);c=tm(c);float z=lin(texture2D(tDepth,vUv).r);if(uReset>.5||!(c.r+c.g+c.b<3.1)){gl_FragColor=vec4(uReset>.5?un(c):vec3(0.),z);return;}
  vec3 m1=vec3(0.),m2=vec3(0.);float best=2.;vec2 bo=vec2(0.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 o=vec2(x,y)*e;vec3 s=toY(tm(texture2D(tColor,vUv+o).rgb));m1+=s;m2+=s*s;float d=texture2D(tDepth,vUv+o).r;if(d<best){best=d;bo=o;}}
  m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.));vec2 v=motionAt(vUv+bo,best),q=vUv-v;
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.){gl_FragColor=vec4(un(c),z);return;}
  float sp=length(v*uRes);vec3 hh=hist(q);if(bad(hh))hh=un(c);vec3 h=toY(tm(hh)),ex=sg*mix(1.6,1.,clamp(sp*.25,0.,1.))+.0015,dl=(h-m1)/ex;float k=max(abs(dl.x),max(abs(dl.y),abs(dl.z)));if(k>1.)h=m1+(h-m1)/k;
  float w=mix(.07,.16,clamp(sp*.12,0.,1.));
  /* what stood here last frame was something nearer that has moved off: start again instead of dragging its colour along */
  vec4 pc=uReproj*vec4(vec3(vUv+bo,best)*2.-1.,1.);float was=pc.w*lin(best),old=texture2D(tHist,q).a;if(old<was*.92-.12)w=max(w,.65);
  gl_FragColor=vec4(un(clamp(toR(mix(h,toY(c),w)),0.,.999)),z);
}`;

const BLURM = `uniform sampler2D tColor,tDepth;uniform vec2 uRes;uniform float uShutter,uFrame;varying vec2 vUv;${MOTION}
void main(){
  vec2 e=6./uRes;vec2 v=motionAt(vUv,texture2D(tDepth,vUv).r);
  if(v.x>1.5)v=vec2(0.);
  for(int i=0;i<4;i++){vec2 q=vUv+(vec2(i&1,i>>1)*2.-1.)*e;vec2 w=motionAt(q,texture2D(tDepth,q).r);if(w.x<1.5&&dot(w,w)>dot(v,v)*1.4)v=w;}
  v*=uShutter;float l=length(v*uRes);vec3 c=texture2D(tColor,vUv).rgb;if(l<1.2){gl_FragColor=vec4(c,1.);return;}
  v*=min(1.,28./l);float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.6*uFrame,vec2(.06711056,.00583715))))-.5;vec3 a=vec3(0.);
  for(int i=0;i<9;i++)a+=min(texture2D(tColor,clamp(vUv+v*((float(i)+n)/8.-.5),vec2(.001),vec2(.999))).rgb,vec3(12.));gl_FragColor=vec4(a/9.,1.);
}`;

const DOWN = `uniform sampler2D tIn;uniform vec2 uRes;uniform float uFirst;varying vec2 vUv;${BAD}
vec3 s(vec2 o){vec3 c=texture2D(tIn,vUv+o/uRes).rgb;if(bad(c))return vec3(0.);return min(c,vec3(24.));}float k(vec3 c){return uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))):1.;}
void main(){vec3 a=s(vec2(-1.,-1.)),b=s(vec2(1.,-1.)),c=s(vec2(-1.,1.)),d=s(vec2(1.,1.)),e=s(vec2(0.));float wa=k(a),wb=k(b),wc=k(c),wd=k(d),we=k(e)*2.;vec3 r=(a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we);
if(uFirst>.5){float m=max(r.r,max(r.g,r.b));r*=smoothstep(.55,1.9,m);}gl_FragColor=vec4(r,1.);}`;
const UP = `uniform sampler2D tIn,tAdd;uniform vec2 uRes;varying vec2 vUv;void main(){vec2 e=1./uRes;vec3 c=texture2D(tIn,vUv).rgb*4.;
for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;c+=texture2D(tIn,vUv+o*e).rgb+texture2D(tIn,vUv+(i<2?vec2(o.x,0.):vec2(0.,o.x))*e).rgb*2.;}gl_FragColor=vec4(texture2D(tAdd,vUv).rgb+c/16.*.85,1.);}`;
/* what the eye is used to: the log average of the picture, followed slowly */
const ADAPT = `uniform sampler2D tIn,tPrev;uniform float uRate,uReset;varying vec2 vUv;${BAD}void main(){float s=0.,w=0.;for(int x=0;x<8;x++)for(int y=0;y<6;y++){vec2 q=(vec2(x,y)+.5)/vec2(8.,6.);vec3 c=texture2D(tIn,q).rgb;if(bad(c))continue;float k=1.-.6*length(q-.5);s+=log2(clamp(dot(c,vec3(.2126,.7152,.0722)),.004,8.))*k;w+=k;}
float n=w>0.?s/w:-2.35,p=texture2D(tPrev,vec2(.5)).r;if(bad(vec3(p)))p=n;gl_FragColor=vec4(uReset>.5?n:mix(p,n,uRate));}`;

const LENS = `uniform sampler2D tColor,tBloom,tAdapt;uniform vec2 uRes;uniform float uTime,uNight,uExp,uBloom,uGrade,uSharp,uAdapt,uRaw;varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
/* Khronos Neutral's hue keeping shoulder with a film toe under it */
vec3 film(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));const float S=.76-.04;if(p>S){float d=1.-S,n=1.-d*d/(p+d-S);c*=n/p;float g=1.-1./(.15*(p-n)+1.);c=mix(c,vec3(n),g);}return c;}
void main(){
  vec2 e=1./uRes;vec3 c=texture2D(tColor,vUv).rgb;
  if(uRaw>.5){gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);return;}
  if(uSharp>0.){vec3 a=texture2D(tColor,vUv+vec2(0.,e.y)).rgb,b=texture2D(tColor,vUv-vec2(0.,e.y)).rgb,f=texture2D(tColor,vUv+vec2(e.x,0.)).rgb,g=texture2D(tColor,vUv-vec2(e.x,0.)).rgb;vec3 lo=min(c,min(min(a,b),min(f,g))),hi=max(c,max(max(a,b),max(f,g)));c=clamp(c+(c*4.-a-b-f-g)*uSharp,lo*.9,hi*1.08);}
  c+=texture2D(tBloom,vUv).rgb*uBloom;
  float ev=clamp((-2.35-texture2D(tAdapt,vec2(.5)).r)*.3,-.38,.3+.22*uNight)*uAdapt;
  c=clamp(film(max(c*uExp*exp2(ev),0.)),0.,1.);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
  float l=dot(c,vec3(.2126,.7152,.0722));
  if(uGrade>.5){
    c=mix(c,c*c*(3.-2.*c),.2*(1.-.45*uNight));
    c+=vec3(.007,.003,-.005)*smoothstep(.45,1.,l)+vec3(-.01,.0,.018)*(1.-smoothstep(.0,.35,l));
    float l2=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l2),c,.96);
    vec2 q=(vUv-.5)*vec2(uRes.x/uRes.y,1.);c*=1.-.14*smoothstep(.45,1.1,length(q));
  }
  float g=h(vUv*uRes+fract(uTime*7.13)*91.7)-.5;c+=g*(.004+.012*(1.-abs(l*2.-1.)));
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

/* ---------- the surface pass: one light material per real material, sharing its cut outs, wind and roughness ---------- */
const S_VERT = `#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#ifdef G_MOVE
uniform mat4 uVP,uPrevVP,uPrevModel;varying vec4 vC,vP;
#ifdef G_INST
attribute vec4 iPrev0,iPrev1,iPrev2,iPrev3;
#endif
#endif
varying vec3 vN;varying vec3 vPv;
void main() {
#include <uv_vertex>
#include <color_vertex>
#include <beginnormal_vertex>
#include <morphinstance_vertex>
#include <morphnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
vN=normalize(transformedNormal);
#include <begin_vertex>
#include <morphtarget_vertex>
#include <skinning_vertex>
#include <project_vertex>
vPv=mvPosition.xyz;
#ifdef G_MOVE
vec4 a=vec4(transformed,1.),b=a;
#ifdef USE_INSTANCING
a=instanceMatrix*a;
#ifdef G_INST
b=mat4(iPrev0,iPrev1,iPrev2,iPrev3)*b;if(distance(a.xyz,b.xyz)>1.2)b=a;/* a copy that changed places, not one that moved */
#else
b=a;
#endif
#endif
vC=uVP*modelMatrix*a;vP=uPrevVP*uPrevModel*b;
#endif
}`;
const S_FRAG = `layout(location=0) out highp vec4 o0;layout(location=1) out highp vec4 o1;
varying vec3 vN,vPv;uniform float uRough,uMetal,uCut,uArt;
#ifdef G_NORMAL
varying vec2 vNormalMapUv;uniform sampler2D normalMap;uniform vec2 uNs;
#endif
#ifdef G_WEAR
varying vec3 vWq,vWn,vWw;uniform sampler2D tGrain;
#ifdef G_ROAD
${ROAD_GLSL.replace(/texture2D/g, 'texture')}
#endif
#endif
#ifdef USE_MAP
varying vec2 vMapUv;uniform sampler2D map;
#endif
#ifdef G_ROUGH
varying vec2 vRoughnessMapUv;uniform sampler2D roughnessMap;
#endif
#ifdef G_MOVE
varying vec4 vC,vP;
#endif
void main(){
#ifdef USE_MAP
if(uCut>0.&&texture(map,vMapUv).a<uCut)discard;
#endif
vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float r=uRough;
#ifdef G_ROUGH
r*=texture(roughnessMap,vRoughnessMapUv).g;
#endif
/* round 9: the relief and the uneven polish of a floor belong in its reflections too, or a tiled hall mirrors like glass */
#ifdef G_WEAR
vec3 gN=abs(normalize(vWn+1e-5));vec2 gUv=gN.y>gN.x&&gN.y>gN.z?vWq.xz:gN.x>gN.z?vWq.zy:vWq.xy;r+=(texture(tGrain,gUv*.083+.4).b-.5)*.16;
#ifdef G_ROAD
if(gN.y>.7)r=roadAt(vWw.xz).x;
#endif
#endif
#ifdef G_NORMAL
{vec3 q0=dFdx(vPv),q1=dFdy(vPv),q1p=cross(q1,n),q0p=cross(n,q0);vec2 s0=dFdx(vNormalMapUv),s1=dFdy(vNormalMapUv);vec3 t=q1p*s0.x+q0p*s1.x,b=q1p*s0.y+q0p*s1.y;float d=max(dot(t,t),dot(b,b));
if(d>0.){d=inversesqrt(d);vec3 mn=texture(normalMap,vNormalMapUv).xyz*2.-1.;n=normalize(t*d*mn.x*uNs.x*.6+b*d*mn.y*uNs.y*.6+n*max(mn.z,.2));}}
#endif
o0=vec4(n.xy,floor(clamp(uMetal,0.,1.)*10.+.5)+clamp(r,.02,.98)+uArt,n.z<0.?-1.:1.);o1=vec4(0.);
#ifdef G_MOVE
if(vC.w>1e-3&&vP.w>1e-3)o1=vec4(clamp((vC.xy/vC.w-vP.xy/vP.w)*.5,-1.,1.),1.,1.);
#endif
}`;
type Std = T.MeshStandardMaterial;
const plain = T.Material.prototype.onBeforeCompile;

class Surfaces {
  private mats = new WeakMap<T.Material, Map<string, T.ShaderMaterial>>(); private owned: T.ShaderMaterial[] = [];
  /* leaving a room: its surface materials go back to the card with it */
  free() { for (const m of this.owned) m.dispose(); this.owned.length = 0; this.mats = new WeakMap(); this.prev = new WeakMap(); this.swapped.length = this.hidden.length = 0; }
  private prev = new WeakMap<T.Object3D, { m: T.Matrix4; still: number; v: number; inst?: T.InstancedBufferAttribute[] }>();
  vp = { value: new T.Matrix4() }; prevVp = { value: new T.Matrix4() };
  private swapped: [T.Mesh, T.Material | T.Material[]][] = [];
  private hidden: T.Object3D[] = [];
  private make(src: T.Material, move: boolean, inst: boolean) {
    let by = this.mats.get(src); if (!by) this.mats.set(src, (by = new Map()));
    const s = src as Std, key = (move ? 'm' : '') + (inst ? 'i' : '') + (s.roughnessMap ? 'r' : '') + (s.normalMap ? 'n' : ''); let g = by.get(key);
    if (!g) {
      const hooked = src.onBeforeCompile !== plain, cut = s.map && (s.alphaTest > 0 || (hooked && !src.userData.wear)) ? s.map : null, rm = s.isMeshStandardMaterial ? s.roughnessMap : null, gloss = s.isMeshStandardMaterial && (s.roughness < 0.62 || !!src.userData.road), /* relief and uneven polish are for reflections, and a matt wall has none */ nm = gloss && !s.alphaTest ? s.normalMap : null;
      const u: U = { uRough: { value: 1 }, uMetal: { value: 0 }, uArt: { value: src.userData.art ? 20 : 0 }, uCut: { value: cut ? s.alphaTest || 0 : 0 }, uVP: this.vp, uPrevVP: this.prevVp, uPrevModel: { value: new T.Matrix4() } };
      const defines: Record<string, number> = {};
      if (move) defines.G_MOVE = 1; if (inst) defines.G_INST = 1; if (rm) defines.G_ROUGH = 1; if (nm) defines.G_NORMAL = 1; if (gloss && hooked && src.userData.wear) defines.G_WEAR = 1; if (defines.G_WEAR && src.userData.road) defines.G_ROAD = 1;
      if (cut) { cut.updateMatrix(); u.map = { value: cut }; u.mapTransform = { value: cut.matrix }; }
      if (rm) { rm.updateMatrix(); u.roughnessMap = { value: rm }; u.roughnessMapTransform = { value: rm.matrix }; }
      if (nm) { nm.updateMatrix(); u.normalMap = { value: nm }; u.normalMapTransform = { value: nm.matrix }; u.uNs = { value: s.normalScale }; }
      g = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S_VERT, fragmentShader: S_FRAG, uniforms: u, defines, side: s.side, depthTest: s.depthTest, depthWrite: true, vertexColors: false, toneMapped: false });
      const h = g as unknown as Record<string, unknown>; if (cut) h.map = cut; if (rm) h.roughnessMap = rm; if (nm) h.normalMap = nm;
      if (s.polygonOffset) { g.polygonOffset = true; g.polygonOffsetFactor = s.polygonOffsetFactor; g.polygonOffsetUnits = s.polygonOffsetUnits; }
      /* whatever a room does to the vertices (wind in the leaves, a cab that hides itself) happens here too */
      if (hooked) { g.onBeforeCompile = (sh, r) => { const f = sh.fragmentShader; src.onBeforeCompile.call(src, sh as never, r); sh.fragmentShader = f; }; g.customProgramCacheKey = () => 'g' + src.customProgramCacheKey(); }
      if (move) { const gm = g, pm = this.prev; g.onBeforeRender = (_r: unknown, _s: unknown, _c: unknown, _g: unknown, o: T.Object3D) => { const p = pm.get(o); if (p) { gm.uniforms.uPrevModel.value.copy(p.m); gm.uniformsNeedUpdate = true; } }; }
      by.set(key, g); this.owned.push(g);
    }
    g.uniforms.uRough.value = s.isMeshStandardMaterial ? s.roughness : 1; g.uniforms.uMetal.value = s.isMeshStandardMaterial ? s.metalness : 0;
    return g;
  }
  render(r: T.WebGLRenderer, scene: T.Scene, cam: T.Camera, rt: T.WebGLRenderTarget) {
    const sw = this.swapped, hid = this.hidden; sw.length = hid.length = 0;
    const hide = (o: T.Object3D) => { o.visible = false; hid.push(o); };
    const flats: [T.LOD, boolean, boolean][] = [];
    const walk = (o: T.Object3D) => {
      if (!o.visible) return;
      /* round 9: thousands of book spines are one flat face as far as soft shadow and reflection go */
      const lod = o.userData.flatSurface ? (o as T.LOD) : null; if (lod) { const [a, b] = lod.levels; lod.autoUpdate = false; flats.push([lod, a.object.visible, b.object.visible]); a.object.visible = false; b.object.visible = true; }
      const m = o as T.Mesh, any = o as unknown as { isPoints?: boolean; isLine?: boolean; isSprite?: boolean; isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
      if (any.isPoints || any.isLine || any.isSprite || o.userData.noAO) { hide(o); return; }
      if (m.isMesh) {
        const list = Array.isArray(m.material) ? m.material : [m.material], a = list[0] as Std;
        /* glass, glows with no depth, the sky and live mirrors are not surfaces; a mirror would draw its whole room again here */
        const skip = !a || list.every((q) => !q || q.transparent || !q.depthWrite || !q.visible || (q as unknown as T.ShaderMaterial).isShaderMaterial) || Object.prototype.hasOwnProperty.call(m, 'onBeforeRender');
        if (skip) { if (o.children.length) { sw.push([m, m.material]); m.material = NONE; } else { hide(o); return; } }
        else {
          let p = this.prev.get(o), move = false, inst = false;
          const im = any.isInstancedMesh ? (o as T.InstancedMesh) : null;
          if (!p) this.prev.set(o, (p = { m: o.matrixWorld.clone(), still: 9, v: im ? im.instanceMatrix.version : 0 }));
          else {
            if (!p.m.equals(o.matrixWorld)) p.still = 0; else p.still++;
            if (im && im.instanceMatrix.version !== p.v && im.count <= 1500 && !im.userData.noVel && !im.geometry.userData.sharedInst) { p.v = im.instanceMatrix.version; p.still = 0; this.track(im, p); }
            move = p.still < 2; inst = move && !!p.inst;
          }
          sw.push([m, m.material]);
          m.material = Array.isArray(m.material) ? m.material.map((q) => (q.transparent ? NONE : this.make(q, move, inst))) : this.make(a, move, inst);
        }
      }
      for (const c of o.children) walk(c);
    };
    walk(scene);
    const bg = scene.background, auto = scene.matrixWorldAutoUpdate, sh = r.shadowMap.enabled, au = r.shadowMap.autoUpdate;
    scene.background = null; scene.matrixWorldAutoUpdate = false; r.shadowMap.autoUpdate = false;
    try { r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); }
    finally {
      scene.background = bg; scene.matrixWorldAutoUpdate = auto; r.shadowMap.autoUpdate = au; void sh;
      for (const [m, q] of sw) m.material = q; for (const o of hid) o.visible = true; for (const [l, a, b] of flats) { l.levels[0].object.visible = a; l.levels[1].object.visible = b; l.autoUpdate = true; }
      for (const [m] of sw) { const p = this.prev.get(m); if (!p) continue; if (p.still < 2) p.m.copy(m.matrixWorld); if (p.inst && p.still < 2) this.keep(m as T.InstancedMesh, p.inst); }
    }
  }
  /* a crowd or a flock: last frame's matrices ride along as four more attributes */
  private track(im: T.InstancedMesh, p: { inst?: T.InstancedBufferAttribute[] }) {
    if (p.inst) return;
    const g = im.geometry; if (g.attributes.iPrev0) { g.userData.sharedInst = true; return; }
    p.inst = [0, 1, 2, 3].map((i) => { const a = new T.InstancedBufferAttribute(new Float32Array(im.instanceMatrix.count * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute('iPrev' + i, a); return a; });
    this.keep(im, p.inst);
  }
  private keep(im: T.InstancedMesh, at: T.InstancedBufferAttribute[]) {
    const s = im.instanceMatrix.array as Float32Array;
    for (let c = 0; c < 4; c++) { const d = at[c].array as Float32Array; for (let i = 0, n = im.count; i < n; i++) { const a = i * 4, b = i * 16 + c * 4; d[a] = s[b]; d[a + 1] = s[b + 1]; d[a + 2] = s[b + 2]; d[a + 3] = s[b + 3]; } at[c].needsUpdate = true; }
  }
}
const NONE = new T.MeshBasicMaterial({ visible: false });

const HALTON = Array.from({ length: 8 }, (_, i) => { const f = (b: number) => { let r = 0, k = 1 / b, n = i + 1; while (n) { r += (n % b) * k; n = Math.floor(n / b); k /= b; } return r - 0.5; }; return [f(2), f(3)]; });
const LEVELS = [
  { scale: 1, ssr: true, blur: true, name: 'full' },
  { scale: 0.85, ssr: true, blur: true, name: '85% resolution' },
  { scale: 0.72, ssr: false, blur: true, name: '72% resolution, probe reflections' },
  { scale: 0.6, ssr: false, blur: false, name: '60% resolution, no motion blur' },
];

export class Fx {
  level = 0; private samples = 2;
  private w = 1; private h = 1;
  private scale = 1;
  private quad = new FullScreenQuad();
  private rt!: { scene: T.WebGLRenderTarget; surf?: T.WebGLRenderTarget; light?: T.WebGLRenderTarget; light2?: T.WebGLRenderTarget; ssr?: T.WebGLRenderTarget; comp?: T.WebGLRenderTarget; a?: T.WebGLRenderTarget; b?: T.WebGLRenderTarget; blur?: T.WebGLRenderTarget; bloom: T.WebGLRenderTarget[]; up: T.WebGLRenderTarget[] };
  private adapt = [target(1, 1, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), target(1, 1, { minFilter: T.NearestFilter, magFilter: T.NearestFilter })];
  private m: Record<string, T.ShaderMaterial> = {};
  private surfaces = new Surfaces();
  private frame = 0; private reset = 2; private last = 0; private night = 0;
  private prevVP = new T.Matrix4(); private prevPos = new T.Vector3(); private prevDir = new T.Vector3(); private dir = new T.Vector3();
  private debug: number;
  calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(private r: T.WebGLRenderer, private scene: T.Scene, private camera: T.PerspectiveCamera, w: number, h: number, debug = '', private lite = false) {
    this.debug = lite ? 0 : ({ ao: 1, ssr: 2, normal: 3, contact: 4 } as Record<string, number>)[debug] ?? 0;
    const v2 = () => ({ value: new T.Vector2() }), t = () => ({ value: null as T.Texture | null }), m4 = () => ({ value: new T.Matrix4() }), v3 = () => ({ value: new T.Vector3() }), f = (n = 0) => ({ value: n });
    const common = () => ({ tDepth: t(), uProj: m4(), uInvProj: m4(), uRes: v2(), uFrame: f() });
    this.m.down = pass(DOWN, { tIn: t(), uRes: v2(), uFirst: f() });
    this.m.up = pass(UP, { tIn: t(), tAdd: t(), uRes: v2() });
    this.m.adapt = pass(ADAPT, { tIn: t(), tPrev: t(), uRate: f(), uReset: f(1) });
    this.m.lens = pass(LENS, { tColor: t(), tBloom: t(), tAdapt: t(), uRes: v2(), uTime: f(), uNight: f(), uExp: f(1), uBloom: f(), uGrade: f(LOOK.grade ? 1 : 0), uSharp: f(lite ? 0 : 0.11), uAdapt: f(1), uRaw: f(this.debug ? 1 : 0) });
    if (!lite) {
      this.m.light = pass(LIGHT, { ...common(), tSurf: t(), uSunV: v3(), uUpV: v3(), uContact: f(), uRadius: f(2.4) }, { SLICES: 2, STEPS: 5 });
      this.m.blur4 = pass(BLUR, { tIn: t(), uRes: v2() });
      this.m.ssr = pass(SSR, { ...common(), tSurf: t(), tColor: t() }, { RAYS: 26 });
      this.m.comp = pass(COMPOSE, { ...common(), tColor: t(), tLight: t(), tSsr: t(), tSurf: t(), uHalf: v2(), uCamWorld: m4(), uFog: { value: new T.Color() }, uSunC: { value: new T.Color() }, uSunW: v3(), uAir: f(), uSsrOn: f(), uAo: f(1.5), uDebug: f(this.debug) });
      this.m.taa = pass(TAA, { tColor: t(), tHist: t(), tDepth: t(), tVel: t(), uReproj: m4(), uRes: v2(), uNF: v2(), uReset: f() });
      this.m.motion = pass(BLURM, { tColor: t(), tDepth: t(), tVel: t(), uReproj: m4(), uRes: v2(), uShutter: f(), uFrame: f() });
    }
    if (lite) { const gl = r.getContext() as WebGL2RenderingContext, n = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array | null; this.samples = n && Array.from(n).some((q) => q >= 2) ? 2 : 0; }
    this.setSize(w, h);
  }
  /* the frame needs half float colour it can draw into; without it the room draws straight to the screen */
  static ok(r: T.WebGLRenderer) { const gl = r.getContext(); return !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); }
  setNight(n: number) { this.night = n; }
  setScene(scene: T.Scene, camera: T.PerspectiveCamera) { this.surfaces.free(); this.scene = scene; this.camera = camera; this.reset = 2; }
  /* over budget: give up resolution first, then traced reflections, then motion blur. False when there is nothing left */
  step(): boolean {
    if (this.lite || this.level >= LEVELS.length - 1) return false;
    this.level++; this.scale = LEVELS[this.level].scale; this.build(); return true;
  }
  get levelName() { return this.lite ? 'lite' : LEVELS[this.level].name; }
  setSize(w: number, h: number) { this.w = Math.max(2, w); this.h = Math.max(2, h); this.build(); }
  private free() { const r = this.rt; if (!r) return; for (const t of [r.scene, r.surf, r.light, r.light2, r.ssr, r.comp, r.a, r.b, r.blur, ...r.bloom, ...r.up]) { t?.depthTexture?.dispose(); t?.dispose(); } }
  private build() {
    this.free();
    const pr = this.r.getPixelRatio() * this.scale, w = Math.round(this.w * pr), h = Math.round(this.h * pr), hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    const near = { minFilter: T.NearestFilter, magFilter: T.NearestFilter } as const;
    const depth = (a: number, b: number) => { const d = new T.DepthTexture(a, b, T.FloatType); d.minFilter = d.magFilter = T.NearestFilter; return d; };
    const bloom: T.WebGLRenderTarget[] = [], up: T.WebGLRenderTarget[] = [];
    for (let i = 0, bw = hw, bh = hh; i < (this.lite ? 4 : 5) && bw > 3 && bh > 3; i++, bw = Math.ceil(bw / 2), bh = Math.ceil(bh / 2)) { bloom.push(target(bw, bh)); if (i) up.push(target(bloom[i - 1].width, bloom[i - 1].height)); }
    if (this.lite) this.rt = { scene: target(w, h, { depthBuffer: true, samples: this.samples }), bloom, up };
    else this.rt = {
      scene: target(w, h, { depthBuffer: true, depthTexture: depth(w, h) }), surf: target(hw, hh, { ...near, depthBuffer: true, count: 2 }),
      light: target(hw, hh, near), light2: target(hw, hh), ssr: target(hw, hh), comp: target(w, h), a: target(w, h), b: target(w, h), blur: target(w, h), bloom, up,
    };
    this.reset = 2;
  }
  private draw(m: T.ShaderMaterial, to: T.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.quad.render(this.r); }
  private cc = new T.Color(); private sun = new T.Vector3(); private sunC = new T.Color(); private tmp = new T.Vector3(); private jit = new T.Matrix4(); private inv = new T.Matrix4(); private vp = new T.Matrix4(); private rep = new T.Matrix4();
  private findSun() {
    let best = 0; this.sun.set(0, 1, 0); this.sunC.setRGB(0, 0, 0);
    this.scene.traverseVisible((o) => { const l = o as T.DirectionalLight; if (l.isDirectionalLight && l.intensity > best) { best = l.intensity; this.sun.setFromMatrixPosition(l.matrixWorld).sub(this.tmp.setFromMatrixPosition(l.target.matrixWorld)).normalize(); this.sunC.copy(l.color).multiplyScalar(Math.min(1, l.intensity / 2.5)); } });
    return Math.min(1, best / 1.2);
  }
  /* round 10: sun shadows are drawn on every other frame. Nothing in a room moves fast enough to show it, and it pays for the finer map */
  private shadows() { const m = this.r.shadowMap; m.autoUpdate = false; if (this.frame & 1 || this.reset > 0) m.needsUpdate = true; }
  render() {
    const r = this.r, { scene, camera: cam, rt } = this, now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000 || 0.016); this.last = now; this.frame++;
    const auto = r.autoClear, cc = r.getClearColor(this.cc), ca = r.getClearAlpha(), W = rt.scene.width, H = rt.scene.height;
    r.autoClear = true;
    let out = rt.scene.texture as T.Texture;
    ART.uArtOn.value = this.debug ? 0 : 1; ART.tArtEye.value = this.adapt[0].texture; ART.uArtEye.value = this.reset > 0 ? 0 : 1 - 0.15 * this.night; ART.uArtTop.value = 0.3 + 0.22 * this.night; ART.uArtExp.value = r.toneMappingExposure;
    if (this.lite) { this.shadows(); r.setRenderTarget(rt.scene); r.render(scene, cam); ART.uArtOn.value = 0; }
    else {
      const L = LEVELS[this.level], taa = !Q.has('notaa') && !this.debug, ssr = L.ssr && !Q.has('nossr'), hw = rt.surf!.width, hh = rt.surf!.height;
      cam.updateMatrixWorld();
      const P = cam.projectionMatrix, e8 = P.elements[8], e9 = P.elements[9];
      this.vp.multiplyMatrices(P, cam.matrixWorldInverse);
      const pos = this.tmp.setFromMatrixPosition(cam.matrixWorld); const dir = this.dir.setFromMatrixColumn(cam.matrixWorld, 2); if (pos.distanceToSquared(this.prevPos) > 9 || dir.dot(this.prevDir) < 0.7) this.reset = Math.max(this.reset, 1); this.prevPos.copy(pos); this.prevDir.copy(dir);
      if (this.reset > 1) this.prevVP.copy(this.vp);
      this.surfaces.vp.value.copy(this.vp); this.surfaces.prevVp.value.copy(this.prevVP);
      const j = HALTON[this.frame % 8]; if (taa) { P.elements[8] += (2 * j[0]) / W; P.elements[9] += (2 * j[1]) / H; } this.jit.copy(P); this.inv.copy(P).invert(); cam.projectionMatrixInverse.copy(this.inv);
      try {
        this.shadows(); r.setRenderTarget(rt.scene); r.render(scene, cam);
        this.surfaces.render(r, scene, cam, rt.surf!);
      } finally { ART.uArtOn.value = 0; P.elements[8] = e8; P.elements[9] = e9; cam.projectionMatrixInverse.copy(P).invert(); }
      r.setClearColor(cc, ca);
      const depth = rt.scene.depthTexture!, surf = rt.surf!.textures[0], vel = rt.surf!.textures[1], F = this.frame % 64;
      const set = (m: T.ShaderMaterial) => { const u = m.uniforms; u.tDepth.value = depth; u.uProj.value = this.jit; u.uInvProj.value = this.inv; u.uFrame.value = taa ? F : 0; return u; };
      const sunK = this.findSun();
      let u = set(this.m.light); u.tSurf.value = surf; u.uRes.value.set(W, H); u.uUpV.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); u.uSunV.value.copy(this.sun).transformDirection(cam.matrixWorldInverse); u.uContact.value = sunK * (1 - this.night * 0.7); this.draw(this.m.light, rt.light!);
      u = this.m.blur4.uniforms; u.tIn.value = rt.light!.texture; u.uRes.value.set(hw, hh); this.draw(this.m.blur4, rt.light2!);
      if (ssr) { u = set(this.m.ssr); u.uRes.value.set(W, H); u.tSurf.value = surf; u.tColor.value = rt.scene.texture; this.draw(this.m.ssr, rt.ssr!); }
      u = set(this.m.comp); u.uRes.value.set(W, H); u.uHalf.value.set(hw, hh); u.tColor.value = rt.scene.texture; u.tLight.value = rt.light2!.texture; u.tSsr.value = rt.ssr!.texture; u.tSurf.value = surf; u.uSsrOn.value = ssr ? 1 : 0; u.uCamWorld.value = cam.matrixWorld;
      const fog = scene.fog as T.FogExp2 | null; u.uAir.value = fog?.isFogExp2 ? Math.min(0.006, fog.density * (Number(Q.get('air')) || 0.45)) : 0; if (fog) u.uFog.value.copy(fog.color); u.uSunC.value.copy(this.sunC).multiplyScalar(1 - this.night * 0.8); u.uSunW.value.copy(this.sun);
      this.draw(this.m.comp, rt.comp!); out = rt.comp!.texture;
      this.rep.copy(this.vp).invert().premultiply(this.prevVP);
      if (taa) {
        u = this.m.taa.uniforms; u.tColor.value = out; u.tHist.value = rt.a!.texture; u.tDepth.value = depth; u.tVel.value = vel; u.uReproj.value = this.rep; u.uRes.value.set(W, H); u.uNF.value.set(cam.near, cam.far); u.uReset.value = this.reset > 0 ? 1 : 0;
        this.draw(this.m.taa, rt.b!); out = rt.b!.texture; const x = rt.a; rt.a = rt.b; rt.b = x;
      }
      if (L.blur && !this.calm && !Q.has('nomb') && !this.debug && this.reset === 0) {
        /* the shutter is open 1/5 of a sixtieth's worth of travel longer than the frame, whatever the frame took */
        u = this.m.motion.uniforms; u.tColor.value = out; u.tDepth.value = depth; u.tVel.value = vel; u.uReproj.value = this.rep; u.uRes.value.set(W, H); u.uFrame.value = F; u.uShutter.value = Math.min(1, 0.0085 / Math.max(dt, 0.004));
        this.draw(this.m.motion, rt.blur!); out = rt.blur!.texture;
      }
      this.prevVP.copy(this.vp);
    }
    /* bloom, from the finished light */
    let u = this.m.down.uniforms, src = out, sw = W, sh = H;
    rt.bloom.forEach((b, i) => { u.tIn.value = src; u.uRes.value.set(sw, sh); u.uFirst.value = i ? 0 : 1; this.draw(this.m.down, b); src = b.texture; sw = b.width; sh = b.height; });
    u = this.m.up.uniforms;
    for (let i = rt.up.length - 1; i >= 0; i--) { const s = i === rt.up.length - 1 ? rt.bloom[i + 1] : rt.up[i + 1]; u.tIn.value = s.texture; u.tAdd.value = rt.bloom[i].texture; u.uRes.value.set(s.width, s.height); this.draw(this.m.up, rt.up[i]); }
    u = this.m.adapt.uniforms; u.tIn.value = out; u.tPrev.value = this.adapt[0].texture; u.uRate.value = 1 - Math.exp(-dt * 1.1); u.uReset.value = this.reset > 0 ? 1 : 0; this.draw(this.m.adapt, this.adapt[1]); this.adapt.reverse();
    u = this.m.lens.uniforms; u.tColor.value = out; const glow = rt.up[0] ?? rt.bloom[0]; u.tBloom.value = glow?.texture ?? null; u.tAdapt.value = this.adapt[0].texture; u.uRes.value.set(W, H); u.uTime.value = (now / 1000) % 60; u.uNight.value = this.night; u.uExp.value = r.toneMappingExposure; u.uBloom.value = glow ? 0.07 * (1 - 0.35 * this.night) : 0; u.uAdapt.value = 1 - 0.15 * this.night;
    this.draw(this.m.lens, null);
    if (this.reset > 0) this.reset--;
    r.autoClear = auto; r.setClearColor(cc, ca);
  }
  dispose() { this.free(); this.surfaces.free(); for (const a of this.adapt) a.dispose(); for (const m of Object.values(this.m)) m.dispose(); this.quad.dispose(); }
}
