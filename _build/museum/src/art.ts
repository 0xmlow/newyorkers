/* THE ART KEEPS ITS OWN COLOURS (round 8, 2026-12-23, from the GPT 6.3 Astra audit). The lens puts every pixel through exposure, the
   eye's slow adaptation and a film curve. That is right for a wall and wrong for a picture: the same work read darker by the door than by
   the window, and its blacks sank. A hung work now leaves its material already undone for whatever the lens is about to do, so it
   arrives on screen as MLow made it, in every room, at every hour. */
import * as T from 'three';
export const ART = { uArtOn: { value: 0 }, tArtEye: { value: null as T.Texture | null }, uArtEye: { value: 1 }, uArtExp: { value: 1 }, uArtTop: { value: 0.3 } };
const FN = `uniform float uArtOn,uArtEye,uArtExp,uArtTop;uniform sampler2D tArtEye;
vec3 artOut(vec3 y){float n=max(y.r,max(y.g,y.b));if(n>.72)y*=(.0784/(1.-min(n,.92))+.44)/n;
float m=min(y.r,min(y.g,y.b));y+=m<.04?sqrt(max(m,0.)/6.25)-m:.04;
float e=texture2D(tArtEye,vec2(.5)).r;return max(y/(uArtExp*exp2(clamp((-2.35-e)*.3,-.38,uArtTop)*uArtEye))-.075*min(exp2(e),.6),0.);}/* the last term is the veil the glow lays over everything */
`;
export function trueColour(m: T.MeshBasicMaterial) {
  m.userData.art = true;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, ART); s.fragmentShader = FN + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(uArtOn>.5)gl_FragColor.rgb=artOut(gl_FragColor.rgb);'); };
  m.customProgramCacheKey = () => 'art';
  return m;
}
