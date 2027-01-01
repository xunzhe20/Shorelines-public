import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'

// Everything the finish can do, with the values it starts from. fx.js puts these in the development panel.
export const FINISH = {
  tone: { on: true, amount: 1 },                                                        // film colour: greener greens, lifted blacks
  split: { on: true, amount: 1, shadows: [.33, .47, .62], lights: [.66, .52, .38], balance: .5 },
  saturation: { on: true, amount: 1.12 },
  contrast: { on: true, amount: .64 },
  rolloff: { on: true, start: .70, amount: .34 },
  vignette: { on: true, amount: .60, reach: .28 },
  grain: { on: true, amount: .030, size: 1 },
  dither: { on: true, amount: 1 },
  bloom: { on: true, amount: 1 }
}
const FLAG = { tone: 'TONE', split: 'SPLIT', saturation: 'SATURATION', contrast: 'CONTRAST', rolloff: 'ROLLOFF', vignette: 'VIGNETTE', grain: 'GRAIN', dither: 'DITHER', bloom: 'BLOOM' }

// The world is drawn in linear light into `scene`. One last shader then does everything at once: exposure, tone mapping, the change to screen colour (each exactly once,
// nothing before or after this touches either), and then the grade. Effects that are switched off are left out of the compiled shader, so they cost nothing.
export function createFilm(renderer, samples) {
  // Three packed channels instead of four wide ones: half the memory traffic for the same picture.
  const slim = renderer.extensions.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType }
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { ...slim, ...o })
  const scene = rt({ samples }), a = rt({ depthBuffer: false }), b = rt({ depthBuffer: false })
  // The picture is first averaged down to an eighth, so a lamp only a few dots wide still gives one round glow.
  const small = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 1.15 }, exposure: { value: 1 } }, vertexShader: VERT,
    fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float cut, exposure; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) c += max(min(texture2D(t, vUv+(vec2(float(i), float(j))*.25-.375)*d).rgb, vec3(12.))*exposure-cut, 0.); gl_FragColor = vec4(c/16., 1.); }' }))
  const blur = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, }, vertexShader: VERT,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      vec3 s(vec2 o){ return texture2D(t, vUv+o).rgb; }
      void main(){ vec3 c = s(vec2(0.))*.20; for (int i = 1; i < 6; i++) { float w = .16*exp(-float(i*i)*.09); c += (s(d*float(i)*1.5)+s(-d*float(i)*1.5))*w; } gl_FragColor = vec4(c, 1.); }`
  }))
  const fx = structuredClone(FINISH), V = (...v) => new THREE.Vector3(...v)
  const uniforms = { t: { value: scene.texture }, glow: { value: b.texture }, exposure: { value: 1 }, grade: { value: 1 }, time: { value: 0 }, wipe: { value: 0 },
    uTone: { value: 1 }, uShadow: { value: V() }, uLight: { value: V() }, uBalance: { value: .5 }, uSat: { value: 1 }, uCon: { value: 0 }, uRoll: { value: new THREE.Vector2() }, uVig: { value: new THREE.Vector2() }, uGrain: { value: new THREE.Vector2() }, uDither: { value: 1 }, uBloom: { value: 1 } }
  const finish = (defines = {}) => new THREE.ShaderMaterial({ uniforms, defines, vertexShader: VERT, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t, glow; uniform float exposure, grade, time, wipe, uTone, uBalance, uSat, uCon, uDither, uBloom; uniform vec3 uShadow, uLight; uniform vec2 uRoll, uVig, uGrain;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 screen(vec3 c){ c = aces(c*.72); return mix(c*12.92, 1.055*pow(max(c, 1e-5), vec3(1./2.4))-.055, step(.0031308, c)); }
      void main(){
        // Linear light.
        vec3 c = texture2D(t, vUv).rgb*exposure;
        #ifdef WIPE
          if (vUv.x < wipe) { gl_FragColor = vec4(mix(screen(c), vec3(1.), step(wipe-.0012, vUv.x)), 1.); return; }
        #endif
        #ifdef BLOOM
          c += texture2D(glow, vUv).rgb*vec3(.42, .26, .20)*uBloom;
        #endif
        // Tone mapping and the change to screen colour, once.
        c = screen(c); vec3 f = c;
        // From here on: grading, on what the eye sees.
        #ifdef TONE
          float green = clamp((f.g-max(f.r*.96, f.b))*9., 0., 1.); f = mix(f, f*mix(vec3(1.), vec3(1.02, 1.12, .66), uTone), green*.8);
        #endif
        #ifdef CONTRAST
          f += uCon*(f*f*(3.-2.*f)-f);
        #endif
        float l = dot(f, vec3(.2627, .5987, .1386));
        #ifdef SATURATION
          f = mix(vec3(l), f, uSat);
        #endif
        #ifdef SPLIT
          { float s_ = smoothstep(uBalance+.22, uBalance-.42, l), h_ = smoothstep(uBalance-.12, uBalance+.48, l); f += uShadow*s_ + uLight*h_*(1.-h_*.35); }
        #endif
        #ifdef TONE
          f = mix(f, .032+f*.93, uTone);
        #endif
        #ifdef ROLLOFF
          { vec3 o_ = max(f-uRoll.x, 0.); f = min(f, uRoll.x) + o_/(1.+o_*uRoll.y*3.2); }
        #endif
        c = mix(c, f, grade);
        #ifdef VIGNETTE
          { vec2 q_ = vUv-.5; float r_ = dot(q_, q_); c *= 1.-uVig.x*r_*smoothstep(0., uVig.y, r_); }
        #endif
        #ifdef GRAIN
          // One grey value for all three channels, strongest in the middle tones, eighteen new sheets a second.
          { vec2 p_ = floor(gl_FragCoord.xy/uGrain.y); float k_ = floor(time*18.)*7.13; c += (hash(p_+k_)+hash(p_*.61+k_*.52)-1.)*uGrain.x*(1.-abs(l*2.-1.)*.6)*mix(.3, 1., grade); }
        #endif
        #ifdef DITHER
          // Less than one step of the screen, in a fixed fine pattern: skies and haze stay free of bands.
          c += (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))-.5)*uDither/255.;
        #endif
        gl_FragColor = vec4(c, 1.);
      }` })
  const full = finish(), plain = finish(), out = new FullScreenQuad(full); let compare = 0
  const apply = () => {
    const u = uniforms, tint = (c, k) => { const m = (c[0] + c[1] + c[2]) / 3; return V(c[0] - m, c[1] - m, c[2] - m).multiplyScalar(k) }
    u.uTone.value = fx.tone.amount; u.uShadow.value.copy(tint(fx.split.shadows, .30 * fx.split.amount)); u.uLight.value.copy(tint(fx.split.lights, .22 * fx.split.amount)); u.uBalance.value = fx.split.balance
    u.uSat.value = fx.saturation.amount; u.uCon.value = fx.contrast.amount; u.uRoll.value.set(fx.rolloff.start, fx.rolloff.amount); u.uVig.value.set(fx.vignette.amount, fx.vignette.reach); u.uGrain.value.set(fx.grain.amount, Math.max(1, fx.grain.size)); u.uDither.value = fx.dither.amount; u.uBloom.value = fx.bloom.amount
    const d = Object.fromEntries(Object.entries(FLAG).filter(([k]) => fx[k].on).map(([, f]) => [f, 1])); if (compare > 0 && compare < 1) d.WIPE = 1
    if (JSON.stringify(d) !== JSON.stringify(full.defines)) { full.defines = d; full.needsUpdate = true }
    u.wipe.value = compare; out.material = compare >= 1 ? plain : full
  }
  // Time spent on the graphics chip, where the browser lets it be read. One question at a time, answered a few frames later.
  const gl = renderer.getContext(), T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), asked = []; let watch = null, open = null
  const timer = { ok: !!T, watch(what, fn) { watch = what && T ? { what, fn } : null }, begin(what) { if (watch?.what !== what || open || asked.length > 6) return; open = gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, open) }, end(what) { if (!open || watch && watch.what !== what) return; gl.endQuery(T.TIME_ELAPSED_EXT); asked.push([open, watch?.fn]); open = null },
    poll() { while (asked.length && gl.getQueryParameter(asked[0][0], gl.QUERY_RESULT_AVAILABLE)) { const [q, fn] = asked.shift(); if (!gl.getParameter(T.GPU_DISJOINT_EXT)) fn?.(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q) } } }
  apply()
  return {
    fx, apply, timer,
    // 0 shows the finished picture, 1 the picture without any finish, anything between puts them side by side.
    get compare() { return compare }, set compare(v) { compare = v; apply() },
    get finish() { return uniforms }, get target() { return scene },
    resize(w, h) { scene.setSize(w, h); const x = Math.max(2, w >> 3), y = Math.max(2, h >> 3); a.setSize(x, y); b.setSize(x, y) },
    look(l) { uniforms.exposure.value = small.material.uniforms.exposure.value = l.exposure; uniforms.grade.value = l.grade },
    render(world, camera, time) {
      timer.poll(); timer.begin('frame')
      renderer.setRenderTarget(scene); renderer.render(world, camera)
      if (fx.bloom.on && compare < 1) {
        const u = blur.material.uniforms, v = small.material.uniforms
        v.t.value = scene.texture; v.d.value.set(1 / b.width, 1 / b.height); renderer.setRenderTarget(b); small.render(renderer)
        u.t.value = b.texture; u.d.value.set(1 / a.width, 0); renderer.setRenderTarget(a); blur.render(renderer)
        u.t.value = a.texture; u.d.value.set(0, 1 / a.height); renderer.setRenderTarget(b); blur.render(renderer)
      }
      uniforms.time.value = time; renderer.setRenderTarget(null); timer.begin('finish'); out.render(renderer); timer.end('finish'); timer.end('frame')
    }
  }
}
