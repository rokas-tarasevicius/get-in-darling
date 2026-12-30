/** Piccadilly Lights. Continuous metre UVs follow the steel tray round the corner.
 * The six feeds share the city's sheet of eight fictional campaigns. */
export const PICCADILLY_SCREEN = /* glsl */ `
uniform sampler2D tScreen;
vec3 campaign(float i, vec2 p) {
  i=mod(i,8.);
  vec2 cell=vec2(mod(i,4.),floor(i*.25));
  return texture(tScreen,(cell+clamp(p,.008,.992))*vec2(.25,.5)).rgb;
}

vec3 piccadilly(vec2 metres) {
  vec2 f=clamp((metres-vec2(0.,6.62))/vec2(44.62,17.56),0.,1.);
  vec2 p=f;
  float offset;
  if(f.x>=.6) {
    p.x=(f.x-.6)/.4;
    offset=6.;
  } else if(f.x>=.392) {
    p=vec2((f.x-.392)/.208,fract(f.y*2.));
    offset=f.y>.5?5.:0.;
  } else if(f.y<.5) {
    p=vec2(fract(f.x/.196),2.*f.y);
    offset=f.x>.196?3.:4.;
  } else {
    // The wide upper panel pans down the artwork.
    offset=7.;
    p=vec2(f.x/.392,f.y-.25+.228*sin(uTime*.71));
  }
  float t=uTime*.125+offset*.117;
  float frame=floor(t)+offset;
  // Wipes travel across the panels at staggered times, between slow camera moves.
  float wipe=smoothstep(-.075,.075,fract(t)*7.-p.x-.08);
  float zoom=.945+.048*cos(6.2831853*t);
  vec2 q=(p-.5)*zoom+.5;
  vec3 print=mix(campaign(frame-1.,q),campaign(frame,q),wipe);
  // Retain saturated midtones when the white letters are bright enough to bloom.
  return print*(1.2+1.42*print)+.006;
}
`;
