import * as THREE from 'three'

// What plays on the LED wall at the photography boards and on its laptop.
// To show a film: put an .mp4 in web/public/world/ and write its name here, for example 'coast.mp4'.
export const VIDEO = ''

export const SCREEN = { uFilm: { value: null }, uHasFilm: { value: 0 }, uPage: { value: null }, uJournal: { value: null }, uSeen: { value: 0 }, uRounds: { value: 0 } }

// Until there is a film, the wall drifts slowly through the stand-in photographs.
export const LED = /* glsl */`
uniform sampler2D uFilm; uniform float uHasFilm;
vec3 still(int k, vec2 p, float t){
  vec4 r = k == 0 ? vec4(20., 24., 616., 396.) : k == 1 ? vec4(17., 484., 299., 645.) : k == 2 ? vec4(341., 454., 623., 620.) : vec4(660., 178., 925., 330.);
  float z = .90-.05*t; vec2 q = .5+(p-.5)*z+vec2(k == 2 ? -.03 : .03, 0.)*(t-.5);
  if (k == 1) q += vec2(sin(q.y*38.+uTime*1.3), cos(q.x*21.+uTime*.9))*vec2(.0045, .0035);
  if (k == 0) q.x += sin(q.y*90.+uTime*1.1)*.0011*smoothstep(.62, .95, q.y);
  return textureLod(uPrints, mix(r.xy, r.zw, clamp(q, .004, .996))/1024., 0.).rgb;
}
vec3 wall(vec2 p){
  if (uHasFilm > .5) return texture2D(uFilm, vec2(p.x, 1.-p.y)).rgb;
  float s = uTime/9.; int a = int(mod(floor(s), 4.)), b = int(mod(floor(s)+1., 4.)); float f = fract(s);
  return mix(still(a, p, f*.9+.1), still(b, p, max(0., f-.9)), smoothstep(.84, 1., f));
}
vec3 led(vec2 p, float fine){
  vec3 c = wall(p); vec2 n = p*vec2(240., 135.), w = fwidth(n), g = fract(n)-.5; float dots = smoothstep(.55, .28, length(g))*1.75, near = smoothstep(.55, .16, max(w.x, w.y))*fine;
  vec2 m = abs(fract(p*4.)-.5); float seam = 1.-.22*fine*step(.4965, max(m.x, m.y));
  return c*mix(1., dots, near)*seam*(.97+.03*sin(p.y*9.-uTime*2.2));
}`

export function startScreens() {
  if (VIDEO) {
    const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', src: new URL(`world/${VIDEO}`, document.baseURI).href })
    v.addEventListener('playing', () => { const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; SCREEN.uFilm.value = t; SCREEN.uHasFilm.value = 1 }, { once: true })
    const go = () => v.play().catch(() => {}); go(); addEventListener('pointerdown', go, { once: true })
  }
}
