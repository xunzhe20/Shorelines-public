import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { SKY, U } from './shared.js'

// Small rings where a leaf or a foot touches the water.
const RINGS = /* glsl */`
uniform vec3 uRing[4];
vec2 rings(vec2 p){ vec2 n = vec2(0.); for (int i = 0; i < 4; i++) { float a = uTime-uRing[i].z; if (a < 0. || a > 4.) continue; vec2 r = p-uRing[i].xy; float l = length(r), w = l-a*.30; n += r/max(l, .03)*sin(w*46.)*exp(-abs(w)*11.)*exp(-a*1.3); } return n; }`
let nextRing = 0
export const ring = (x, z) => U.uRing.value[nextRing++ % 4].set(x, z, U.uTime.value)

const shader = {
  name: 'Shoreline water',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vW, vDeep, vLit;
    ${SKY}
    void main(){ vDeep = skyColor(vec3(0., .5, 0.))*vec3(.10, .20, .18); vLit = skyColor(vec3(0., .35, 0.))*.55 + skyColor(normalize(uSun+vec3(0., .05, 0.)))*.35; vUv4 = textureMatrix*vec4(position, 1.); vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse, uHeight, uWaterN, uNoise; uniform float uTime, uLevel; uniform vec4 uGrid; uniform vec3 uBot; uniform float uMirror;
    varying vec4 vUv4; varying vec3 vW, vDeep, vLit;
    ${SKY}
    ${RINGS}
    void main(){
      vec2 p = vW.xz, g = (vec2(p.x, -p.y)-uGrid.xy)/uGrid.zw;
      float inside = step(0., g.x)*step(g.x, 1.)*step(0., g.y)*step(g.y, 1.);
      float slow = texture2D(uNoise, p*.02).r;
      float swash = .016*sin(uTime*.55 + slow*14.);
      float d = mix(2.4, uLevel - texture2D(uHeight, g).r + swash, inside);
      if (d < 0.) discard;
      vec3 V = cameraPosition-vW; float dist = length(V); V /= dist;
      vec2 n = (texture2D(uWaterN, p*.07 + vec2(.010,.006)*uTime).xy-.5) + (texture2D(uWaterN, p*.19 - vec2(.012,.017)*uTime).xy-.5)*.8 + (texture2D(uWaterN, p.yx*.47 + vec2(.03,-.02)*uTime).xy-.5)*.35;
      n *= mix(.10, .62, smoothstep(.05, 1.1, d))*(1.-smoothstep(25., 160., dist)*.55);
      vec2 r = p-uBot.xy; float rl = length(r);
      n += r/max(rl, .05)*sin(rl*17.-uTime*7.)*exp(-rl*1.7)*uBot.z*.35;
      n += rings(p)*.30;
      vec3 N = normalize(vec3(n.x, 1., n.y));
      float F = .02 + .98*pow(1.-max(dot(V, N), 0.), 5.);
      F = min(F, .92);
      vec2 uv = vUv4.xy/vUv4.w + n*vec2(.055,.10);
      vec3 rd = reflect(-V, N); rd.y = abs(rd.y);
      vec3 refl = uMirror > .5 ? texture2D(tDiffuse, clamp(uv, .002, .998)).rgb : skyColor(rd);
      refl += uCore*pow(max(dot(reflect(-V, N), uSun), 0.), 150.)*2.6;
      vec3 T = exp(-d*vec3(2.1, 1.0, 1.15));
      float t = dot(T, vec3(.3333));
      vec3 body = vDeep*(1.-t);
      vec3 col = refl*F + body*(1.-F);
      float alpha = 1.-(1.-F)*t;
      float sea = smoothstep(6., 15., p.x - p.y*.30);
      vec3 q = texture2D(uNoise, p*.55 + n*.10).rgb, q2 = texture2D(uNoise, p*1.9).rgb;
      float edge = smoothstep(.030, .0, d)*.9;
      float wave = fract(uTime*.045 + slow*2.), dl = mix(.30, .02, wave);
      edge += smoothstep(.016, .0, abs(d-dl-(q.r-.5)*.07))*smoothstep(0., .25, wave)*smoothstep(1., .75, wave)*.8;
      float lace = smoothstep(.50, .66, q.g*.55+q2.g*.45 + edge*.16);
      float foam = clamp(edge*lace*mix(.0, 1., sea), 0., 1.)*.8;
      col = mix(col, vLit, foam); alpha = mix(alpha, 1., foam);
      float soft = smoothstep(0., .012, d);
      col *= soft; alpha *= soft;
      gl_FragColor = vec4(addFog(col/max(alpha, .001), vW)*alpha, alpha);
    }`
}

export function createWater(terrain, tex, size) {
  const geo = new THREE.PlaneGeometry(1800, 1800)
  const water = new Reflector(geo, { textureWidth: size[0], textureHeight: size[1], clipBias: .002, shader, multisample: 0 })
  const { x0, y0, st, nx, ny } = terrain.grid
  Object.assign(water.material.uniforms, U, {
    uHeight: { value: terrain.heightMap }, uWaterN: { value: tex.water }, uBot: { value: new THREE.Vector3() }, uMirror: { value: 1 },
    uGrid: { value: new THREE.Vector4(x0, y0, (nx - 1) * st, (ny - 1) * st) }
  })
  Object.assign(water.material, { transparent: true, premultipliedAlpha: true, depthWrite: false })
  water.rotation.x = -Math.PI / 2
  water.renderOrder = 5; water.camera.layers.enable(2)
  // The mirror image is the most expensive part, so it is redrawn only every few frames.
  const draw = water.onBeforeRender; let n = 0
  water.every = 3; water.sharp = false
  // It is not redrawn at all while no sea or puddle is in view. Marks on the water, near and far, tell whether any is.
  const marks = [], v = new THREE.Vector3(); let seen = true
  for (let x = x0; x < x0 + (nx - 1) * st; x += 2.6) for (let y = y0; y < y0 + (ny - 1) * st; y += 2.6) if (terrain.heightAt(x, -y) < .24) marks.push([x, -y])
  for (let i = 0; i < 72; i++) { const a = i / 72 * 6.2832, x = Math.cos(a), z = Math.sin(a); let r = 60; while (r > 4 && !(x * r > x0 + 1 && x * r < x0 + (nx - 2) * st && -z * r > y0 + 1 && -z * r < y0 + (ny - 2) * st)) r -= 2; if (terrain.heightAt(x * r, z * r) < .1) marks.push([x * 140, z * 140], [x * 60, z * 60]) }
  water.watch = l => { for (const p of l) marks.push([p[0], -p[1]]) }
  const look = camera => { for (const [x, z] of marks) { v.set(x, .05, z).project(camera); if (v.z < 1 && Math.abs(v.x) < 1.12 && Math.abs(v.y) < 1.12) return true } return false }
  water.onBeforeRender = (r, s, camera, ...a) => { if (!water.every) return; const due = n++ % (water.sharp ? 2 : water.every) === 0, now = due || !seen ? look(camera) : seen; if (now && (due || !seen)) draw.call(water, r, s, camera, ...a); seen = now }
  water.marks = () => [marks.length, seen]
  water.setMirror = every => { water.every = every; water.material.uniforms.uMirror.value = every ? 1 : 0 }
  return water
}

// Rainwater left in the hollows of the beach.
export function createPuddles(list, terrain, tex, water) {
  const { x0, y0, st, nx, ny } = terrain.grid, group = new THREE.Group()
  const mat = new THREE.ShaderMaterial({
    transparent: true, premultipliedAlpha: true, depthWrite: false,
    uniforms: { ...U, uHeight: { value: terrain.heightMap }, uWaterN: { value: tex.water }, uFar: { value: null }, uFarMat: { value: new THREE.Matrix4() }, uBotSee: { value: null }, uSeeScale: { value: 1 }, uMirror: water.material.uniforms.uMirror, uGrid: { value: new THREE.Vector4(x0, y0, (nx - 1) * st, (ny - 1) * st) } },
    vertexShader: 'varying vec3 vW; varying vec2 vP; void main(){ vP = position.xy; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uHeight, uWaterN, uNoise, uFar, uBotSee; uniform mat4 uFarMat; uniform float uTime, uLevel, uMirror; uniform vec4 uGrid; varying vec3 vW; varying vec2 vP; uniform float uSeeScale;
      ${SKY}
      ${RINGS}
      void main(){
        vec2 g = (vec2(vW.x, -vW.z)-uGrid.xy)/uGrid.zw;
        float d = vW.y - texture2D(uHeight, g).r + (texture2D(uNoise, vW.xz*.55).g-.5)*.022; d *= smoothstep(1., .82, length(vP));
        if (d < .001) discard;
        vec3 V = cameraPosition-vW; float dist = length(V); V /= dist;
        vec2 n = (texture2D(uWaterN, vW.xz*.32+uTime*vec2(.012, .007)).xy-.5)*.05 + rings(vW.xz)*.16;
        vec3 N = normalize(vec3(n.x, 1., n.y)), rd = reflect(-V, N); rd.y = abs(rd.y);
        float F = .03 + .97*pow(1.-max(dot(V, N), 0.), 4.);
        // Trees stand to the west and south, so the reflection darkens that way and opens to the sky over the sea.
        float az = atan(rd.x, -rd.z), wood = smoothstep(.10, -.55, rd.x*.8-rd.z*.55), line = .20 + .16*texture2D(uNoise, vec2(az*.9, .3)).r + .10*texture2D(uNoise, vec2(az*3.7, .6)).g;
        vec3 sky = skyColor(rd), trees = vec3(.020, .028, .012)+uSky1*.05;
        vec3 refl = mix(sky, trees, wood*smoothstep(line+.05, line-.05, rd.y));
        // Trees, hut and sky come from the sea's own mirror picture, looked up far along the reflected ray.
        vec4 q = uFarMat*vec4(vW + rd*16., 1.); vec2 fuv = q.xy/q.w;
        if (uMirror > .5 && q.w > 0.) refl = mix(refl, texture2D(uFar, clamp(fuv, .003, .997)).rgb, smoothstep(-.02, .16, fuv.x)*smoothstep(1.02, .84, fuv.x)*smoothstep(1.02, .82, fuv.y)*smoothstep(-.02, .1, fuv.y));
        vec4 see = texture2D(uBotSee, gl_FragCoord.xy/vec2(textureSize(uBotSee, 0))/uSeeScale + n*.12); refl = mix(refl, see.rgb, see.a);
        refl += uCore*pow(max(dot(rd, uSun), 0.), 160.)*4.;
        float a = smoothstep(0., .014, d), al = mix(F, 1., mix(.35, .72, smoothstep(0., .05, d)))*a;
        vec3 col = mix(vec3(.026, .021, .015), refl, clamp(F*1.25+.06, 0., 1.));
        gl_FragColor = vec4(addFog(col, vW)*al, al);
      }`
  })
  for (const [x, y, r, level, long, turn] of list) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), mat); m.rotation.set(-Math.PI / 2, 0, turn); m.scale.set(r * long, r, 1); m.position.set(x, level, -y); m.renderOrder = 4; m.layers.set(1); group.add(m)
  }
  // Whether a point is in standing water, for rings and footsteps.
  const level = (x, z) => {
    for (const [a, b, r, l, long, turn] of list) { const u = x - a, v = -z - b, c = Math.cos(turn), s = Math.sin(turn); if (Math.hypot((u * c + v * s) / long, v * c - u * s) < r * .9 && l > terrain.heightAt(x, z) + .003) return l }
    return null
  }
  const at = (x, z) => level(x, z) !== null
  // Reflections of whoever stands near a puddle: mirrored copies, drawn only while they are close.
  const see = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), scene = new THREE.Scene(), flip = new THREE.Matrix4(), pairs = [], size = new THREE.Vector2(), clear = new THREE.Color(), inv = new THREE.Matrix4()
  scene.matrixWorldAutoUpdate = false; mat.uniforms.uBotSee.value = see.texture
  const adopt = actor => { actor.object.updateMatrixWorld(true); actor.object.traverse(o => {
    if (!o.isMesh || o.userData.noShadow) return
    const skin = o.isSkinnedMesh, look = new THREE.ShaderMaterial({ vertexColors: !!o.geometry.attributes.color && !o.userData.lamp, uniforms: { ...U, tone: { value: o.material.color }, lit: { value: o.userData.lamp ? new THREE.Color(1, .4, .1) : new THREE.Color(0, 0, 0) } },
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        varying vec3 vN, vT; void main(){ vec3 transformed = position, objectNormal = normal;
        #ifdef USE_SKINNING
          mat4 m_ = skinWeight.x*getBoneMatrix(skinIndex.x) + skinWeight.y*getBoneMatrix(skinIndex.y) + skinWeight.z*getBoneMatrix(skinIndex.z) + skinWeight.w*getBoneMatrix(skinIndex.w);
          transformed = (bindMatrixInverse*m_*bindMatrix*vec4(position, 1.)).xyz; objectNormal = mat3(bindMatrixInverse*m_*bindMatrix)*normal;
        #endif
        #ifdef USE_COLOR
          vT = color;
        #else
          vT = vec3(1.);
        #endif
        vN = mat3(modelMatrix)*objectNormal; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(transformed, 1.); }`,
      fragmentShader: 'uniform vec3 tone, lit, uSun, uSky1, uSky2; varying vec3 vN, vT; void main(){ vec3 n = normalize(vN); n.y = -n.y; gl_FragColor = vec4(tone*vT*(mix(uSky1, uSky2, .5)*(.55+.35*n.y) + vec3(1., .72, .45)*max(dot(n, uSun), 0.)*.9) + lit, 1.); }' })
    const c = skin ? new THREE.SkinnedMesh(o.geometry, look) : new THREE.Mesh(o.geometry, look)
    if (skin) { c.skeleton = o.skeleton; c.bindMatrix = o.bindMatrix; c.bindMatrixInverse = o.bindMatrixInverse; c.bindMode = 'detached' }
    c.matrixAutoUpdate = false; c.frustumCulled = false; scene.add(c); pairs.push([c, o, actor])
  }) }
  const draw = (renderer, camera) => {
    let near = null
    for (const [, , a] of pairs) if (!near && a.object.visible) near = list.find(q => Math.hypot(a.object.position.x - q[0], a.object.position.z + q[1]) < q[2] * q[4] + 2.2)
    mat.uniforms.uFar.value = water.material.uniforms.tDiffuse.value; mat.uniforms.uFarMat.value.copy(water.material.uniforms.textureMatrix.value).multiply(inv.copy(water.matrixWorld).invert())
    if (!near && !see.live) return
    renderer.getDrawingBufferSize(size); const w = Math.max(2, size.x >> 1), h = Math.max(2, size.y >> 1); if (see.width !== w || see.height !== h) see.setSize(w, h)
    mat.uniforms.uSeeScale.value = 2
    see.live = !!near
    flip.makeScale(1, -1, 1).setPosition(0, near ? 2 * near[3] : 0, 0)
    for (const [c, o, a] of pairs) { c.visible = !!near && a.object.visible && Math.hypot(a.object.position.x - near[0], a.object.position.z + near[1]) < near[2] * near[4] + 2.4; c.matrixWorld.multiplyMatrices(flip, o.matrixWorld) }
    const t = renderer.getRenderTarget(), a = renderer.getClearAlpha(); renderer.getClearColor(clear); renderer.setClearColor(0, 0); renderer.setRenderTarget(see); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(t); renderer.setClearColor(clear, a)
  }
  return { group, at, level, adopt, draw }
}
