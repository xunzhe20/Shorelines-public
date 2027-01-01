import * as THREE from 'three'

// Uniforms used by every material, so changing the light or tide is a single write.
export const U = {
  uTime: { value: 0 }, uLevel: { value: 0 },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSky0: { value: new THREE.Vector3() }, uSky1: { value: new THREE.Vector3() },
  uSky2: { value: new THREE.Vector3() }, uSky3: { value: new THREE.Vector3() },
  uGlow: { value: new THREE.Vector3() }, uCore: { value: new THREE.Vector3() },
  uFog: { value: .006 }, uFogP: { value: new THREE.Vector3(9, .09, .97) }, uCloudP: { value: new THREE.Vector3(.011, .0032, .0011) }, uHalo: { value: new THREE.Vector2(1, 1) }, uContact: { value: new THREE.Vector2(1, 1) }, uStand: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, .001, -99)) }, uLamp: { value: 1 },
  // The hut lamp can be switched off, and the camp fire flickers. The fourth number is how far each one reaches.
  uHut: { value: 1 }, uHutAt: { value: new THREE.Vector4(0, -99, 0, 1) }, uFireAt: { value: new THREE.Vector4(0, -99, 0, 1) }, uBlaze: { value: 1 }, // 1 is the fire as it always burns; a fresh log takes it higher for a while
  uCloud: { value: 0 }, uNoise: { value: null }, uWind: { value: 1 }, uRain: { value: .4 },
  // Shadows of whoever moves about (visitor, dog, cat, survey robot), drawn from the sun every frame.
  uBotMap: { value: null }, uBotMat: { value: [0, 1, 2, 3].map(() => { const m = new THREE.Matrix4().makeScale(0, 0, 0); m.elements[12] = m.elements[13] = 9; return m }) },
  uBotAt: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -99, 0, 0)) },
  // Shadows of everything that stands still, drawn once per light. `uAmb` is the light arriving from six sides, `uEnv` the sky as seen in wet or polished things.
  uSunMap: { value: null }, uSunMat: { value: new THREE.Matrix4() }, uAmb: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, uEnv: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uAmbient: { value: 1 },
  // Lamplight on everything near it, and how much of the night there is.
  uGlowMap: { value: null }, uGlowAt: { value: new THREE.Vector4() }, uNight: { value: 0 },
  // Rings on the water: x, z and start time.
  uRing: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, -99)) }
}

export const SKY = /* glsl */`
uniform vec3 uSun, uSky0, uSky1, uSky2, uSky3, uGlow, uCore; uniform float uFog; uniform vec3 uFogP;
vec3 skyColor(vec3 d){
  float z = clamp(d.y, 0., 1.);
  vec3 c = mix(uSky0, uSky1, clamp(z/.08, 0., 1.));
  c = mix(c, uSky2, clamp((z-.08)/.20, 0., 1.));
  c = mix(c, uSky3, clamp((z-.28)/.72, 0., 1.));
  float k = max(dot(d, uSun), 0.), k2 = k*k, k4 = k2*k2, k8 = k4*k4, k16 = k8*k8;
  return c + uGlow*k4*k2 + uCore*k16*k16*k8;
}
vec3 addFog(vec3 col, vec3 world){
  if (uFog <= 0.) return col;
  vec3 v = world - cameraPosition; float dist = length(v); vec3 d = v/max(dist, .001);
  float low = exp(-max(world.y, 0.)*uFogP.y);
  float f = 1. - exp(-uFog*max(dist-uFogP.x, 0.)*low);
  d.y = max(d.y*.35, .015);
  return mix(col, skyColor(normalize(d))*.9, clamp(f, 0., uFogP.z));
}`

export const WIND = /* glsl */`
uniform float uWind;
float gust(vec2 p){ float t = uTime*.32; return uWind*(.42 + .34*sin(t + p.x*.07 + p.y*.045) + .24*sin(t*2.7 + p.x*.13 - p.y*.09)); }`
const BOT = /* glsl */`
uniform sampler2D uBotMap; uniform mat4 uBotMat[4]; uniform vec4 uBotAt[4]; uniform highp sampler2DShadow uSunMap; uniform mat4 uSunMat; uniform vec3 uAmb[6], uEnv[4]; uniform float uAmbient; uniform sampler2D uGlowMap; uniform vec4 uGlowAt, uHutAt, uFireAt; uniform float uHut, uLamp, uBlaze;
vec3 lamplight(vec3 w, vec3 n, float flat_){
  vec2 q = w.xz*uGlowAt.zw+uGlowAt.xy; if (uLamp < .02 || q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec3(0.);
  vec4 g = texture2D(uGlowMap, q); vec3 on = vec3(1., uHut, uBlaze*(.86+.20*sin(uTime*11.3)*sin(uTime*7.1+1.3))); float k = dot(g.rgb, on); if (k < .002) return vec3(0.);
  // Things that stand up are lit from the side the light comes from, and less the higher they reach above it.
  if (flat_ < .5 && k > .03) { float e = .006, a = dot(texture2D(uGlowMap, q+vec2(e, 0.)).rgb, on), b = dot(texture2D(uGlowMap, q+vec2(0., e)).rgb, on); vec3 to = normalize(vec3(a-k, .22*k+.002, b-k)); k *= (.40+.85*max(dot(n, to), 0.))*exp(-max(w.y-g.a-.2, 0.)*.55); }
  return vec3(1., .51, .21)*k*uLamp;
}
float oneShadow(vec3 q, float tile){
  if (q.x < .015 || q.y < .015 || q.x > .985 || q.y > .985 || q.z > .99) return 1.;
  float r = .0018 + .016*clamp(q.z-.3333, 0., 1.), s = 0.;
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) s += step(q.z-.0037, texture2D(uBotMap, vec2((clamp(q.x+float(i)*r, .004, .996)+tile)/4., q.y+float(j)*r)).r);
  return mix(s/9., 1., smoothstep(.80, .98, q.z));
}
// Each moving body only touches a thin column behind it, so everywhere else this costs almost nothing.
float botShadow(vec3 w){
  float s = 1.;
  for (int i = 0; i < 4; i++) { vec3 d = w-uBotAt[i].xyz; float t = dot(d, uSun), r = uBotAt[i].w; if (dot(d, d)-t*t < r*r*2. && t < r) s = min(s, oneShadow((uBotMat[i]*vec4(w, 1.)).xyz*.5+.5, float(i))); }
  return s;
}
// Beyond sixteen metres one read is enough: the difference is smaller than a dot. Closer in, five soft reads of the still shadow picture; the graphics chip blends the four texels round each of them.
float sunShade(vec3 w, vec3 n){
  vec3 q = (uSunMat*vec4(w + n*.05, 1.)).xyz; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  q.z -= .0006; { vec3 v_ = w-cameraPosition; if (dot(v_, v_) > 260.) return texture(uSunMap, q); } const float a = 2.1/2048., b = .9/2048.;
  return (texture(uSunMap, q)*1.4 + texture(uSunMap, q+vec3(a, b, 0.)) + texture(uSunMap, q+vec3(-a, -b, 0.)) + texture(uSunMap, q+vec3(b, -a, 0.)) + texture(uSunMap, q+vec3(-b, a, 0.)))/5.4;
}
vec3 ambient(vec3 n){ vec3 s = n*n; return s.x*(n.x > 0. ? uAmb[0] : uAmb[1]) + s.y*(n.y > 0. ? uAmb[2] : uAmb[3]) + s.z*(n.z > 0. ? uAmb[4] : uAmb[5]); }
vec3 mirrored(vec3 d, float rough){
  float z = clamp(d.y, 0., 1.); vec3 c = mix(mix(mix(uEnv[0], uEnv[1], clamp(z/.08, 0., 1.)), uEnv[2], clamp((z-.08)/.20, 0., 1.)), uEnv[3], clamp((z-.28)/.72, 0., 1.));
  float k = max(dot(d, uSun), 0.), k2 = k*k, k4 = k2*k2, k8 = k4*k4; c += uGlow*k4*k2 + uCore*k8*k8;
  return mix(c*uAmbient, ambient(d), smoothstep(.12, .70, rough));
}
// Slow openings in the cloud: the sun moves over the site in broad soft patches.
uniform float uCloud; uniform vec3 uCloudP;
float opening(vec3 w){ return uCloud < .001 ? 1. : mix(1., smoothstep(.36, .62, texture2D(uNoise, w.xz*uCloudP.x+uTime*uCloudP.yz).r)*1.35+.08, uCloud); }`
// The first directional light is the sun. Faces turned away from it need no shadow at all.
const LIGHTS = far => THREE.ShaderChunk.lights_fragment_begin
  .replace('IncidentLight directLight;', `IncidentLight directLight; float shade_ = 1.;
    #if NUM_DIR_LIGHTS > 0
      if (dot(geometryNormal, directionalLights[0].direction) > 0.) { shade_ = sunShade(vW, inverseTransformDirection(normalize(vNormal), viewMatrix)); ${far ? '' : 'if (shade_ > .01) shade_ *= botShadow(vW);'} } shade_ *= opening(vW);
    #endif`)
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\t#if UNROLLED_LOOP_INDEX == 0\n\t\tdirectLight.color *= shade_;\n\t\t#endif')
const SKYLIGHT = kind => `{ vec3 wn_ = inverseTransformDirection(geometryNormal, viewMatrix); irradiance += PI*lamplight(vW, wn_, ${kind === 'ground' ? '1.' : '0.'})${kind === 'baked' ? '*.55' : ''};
  #ifdef STANDARD
    iblIrradiance += PI*ambient(wn_); radiance += mirrored(inverseTransformDirection(normalize(mix(reflect(-geometryViewDir, geometryNormal), geometryNormal, material.roughness*material.roughness)), viewMatrix), material.roughness);
  #else
    irradiance += PI*ambient(wn_);
  #endif
}`
// Works out the light from six sides from the same colours the sky is painted with.
export function readSky(fill) {
  const E = U.uEnv.value, sun = U.uSun.value, g = U.uGlow.value, k = U.uCore.value, c = new THREE.Vector3(), d = new THREE.Vector3(), at = d => {
    const z = THREE.MathUtils.clamp(d.y, 0, 1); c.copy(E[0]).lerp(E[1], Math.min(1, z / .08)).lerp(E[2], THREE.MathUtils.clamp((z - .08) / .2, 0, 1)).lerp(E[3], THREE.MathUtils.clamp((z - .28) / .72, 0, 1))
    const s = Math.max(d.dot(sun), 0); return c.addScaledVector(g, s ** 6).addScaledVector(k, s ** 40)
  }
  const N = 1200, sum = U.uAmb.value.map(v => { v.set(0, 0, 0); return 0 })
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996323; d.set(Math.cos(a) * r, y, Math.sin(a) * r); const v = at(d)
    ;[d.x, -d.x, d.y, -d.y, d.z, -d.z].forEach((w, j) => { if (w > 0) { U.uAmb.value[j].addScaledVector(v, w); sum[j] += w } })
  }
  U.uAmb.value.forEach((v, j) => v.multiplyScalar(U.uAmbient.value / sum[j]))
  // The weak second light from the land side is folded into the six sides as well, so no surface has to work out a second lamp.
  if (fill) [-.694, .509, .509].forEach((w, a) => { const j = a * 2 + (w > 0 ? 0 : 1), k = Math.abs(w) * fill.power * .43; U.uAmb.value[j].add(c.set(...fill.color).multiplyScalar(k)) })
}
// For everything dry and dull: the same look for much less work per pixel.
export const dull = ({ roughness, metalness, ...o } = {}) => new THREE.MeshLambertMaterial(o)

// Adds world-space fog and lets a material supply its own colour, roughness and normal code.
export function patch(mat, o = {}) {
  mat.fog = false
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime;\n${WIND}\n${o.vertexHead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertex || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w_ = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          w_ = instanceMatrix*w_;
        #endif
        vW = (modelMatrix*w_).xyz; }`)
    let f = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime, uLevel, uRain; uniform sampler2D uNoise;\n${SKY}\n${BOT}\n${o.head || ''}`)
      .replace('#include <lights_fragment_begin>', LIGHTS(o.far))
      .replace('#include <lights_fragment_maps>', SKYLIGHT(o.lamps))
      .replace('#include <opaque_fragment>', `outgoingLight = addFog(outgoingLight, vW);\n#include <opaque_fragment>`)
    if (o.color) f = f.replace('#include <map_fragment>', `#include <map_fragment>\n${o.color}`)
    if (o.tint) f = f.replace('#include <color_fragment>', o.tint)
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${o.rough};`)
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal}`)
    if (o.light) f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${o.light}`)
    s.fragmentShader = f
  }
  mat.customProgramCacheKey = () => o.key || 'plain'
  return mat
}
