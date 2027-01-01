import * as THREE from 'three'
import { patch, U, dull } from './shared.js'
import { ring } from './water.js'

const rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], ang = a => Math.atan2(Math.sin(a), Math.cos(a)), { damp, clamp } = THREE.MathUtils
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3()
const geom = (v, idx, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g }
// A body turned from rings along z: [z, y, half width, half height, r, g, b].
function turned(rings, n = 8) {
  const v = [], c = [], f = []; rings.forEach(([z, y, w, h, r, g, b, under]) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, lo = Math.sin(a) < -.2 && under; v.push(Math.cos(a) * w, y + Math.sin(a) * h, z); c.push(...(lo || [r, g, b])) } })
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; f.push(a, a + n, b, b, a + n, b + n) } return { v, c, f }
}
const join = parts => { const v = [], c = [], f = []; for (const o of parts) { const k = v.length / 3; v.push(...o.v); c.push(...o.c); f.push(...o.f.map(i => i + k)) } return geom(v, f, c) }
const flat = (pts, col, faces) => ({ v: pts.flat(), c: pts.flatMap(() => col), f: faces })

// Ribbon weed and sea grass on the drowned stone and the bed around it. Moves in the shader, bends with the tide.
export function createWeed(terrain, spots, count) {
  const seg = 6, v = [], f = [], c = []; for (let i = 0; i <= seg; i++) { const t = i / seg, w = .045 * (1 - t * .75) * (i ? 1 : .6); v.push(-w, t, 0, w, t, 0); c.push(t, t, t, t, t, t); if (i < seg) f.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
  const mesh = new THREE.InstancedMesh(geom(v, f, c), patch(dull({ side: THREE.DoubleSide, roughness: .5 }), { key: 'weed', vertexHead: 'attribute vec3 color; varying float vT; varying float vI;',
    vertex: '{ vT = color.r; vec4 o_ = instanceMatrix*vec4(0., 0., 0., 1.); vI = fract(o_.x*3.7+o_.z*5.1); float a_ = vT*vT, w_ = uTime*(.7+vI*.4)+o_.x*.9+o_.z*.7; transformed.x += (sin(w_)*.26 + sin(w_*2.3+vT*3.)*.09)*a_; transformed.z += (cos(w_*.8)*.20+.18)*a_; transformed.y *= 1.-.16*a_*abs(sin(w_)); }',
    head: 'varying float vT; varying float vI;', color: 'diffuseColor.rgb = mix(mix(vec3(.030, .050, .016), vec3(.085, .125, .030), vT), mix(vec3(.060, .030, .014), vec3(.165, .095, .030), vT), step(.62, vI)); if (vW.y > uLevel-.01) diffuseColor.rgb *= .6;' }), count)
  let n = 0; for (let i = 0; i < count * 6 && n < count; i++) { const o = spots[i % spots.length], x = o[0] + rand(-1, 1) * (o[2] || 1.2), z = o[1] + rand(-1, 1) * (o[2] || 1.2), y = terrain.heightAt(x, z); if (y > -.10) continue; const H = Math.min(rand(.18, .62), -y * .92 + .05); mesh.setMatrixAt(n++, m.compose(p.set(x, y - .02, z), q.setFromEuler(e.set(0, rand(0, 6), 0)), s.set(rand(.7, 1.3), H, 1))) }
  mesh.count = n; mesh.frustumCulled = false; mesh.layers.set(1); mesh.computeBoundingSphere(); return mesh
}

// Mudskippers between the pools: long stillness, a wriggle, a hop, and into the water when someone comes near.
export function createSkippers(places, terrain, homes) {
  const M = [.105, .085, .058], L = [.21, .18, .13], g = join([turned([[-.50, .10, .02, .03, ...M], [-.42, .13, .13, .12, ...M, L], [-.25, .13, .155, .145, ...M, L], [0, .11, .13, .13, ...M, L], [.28, .09, .07, .10, ...M, L], [.50, .08, .012, .07, ...M]], 7),
    turned([[-.44, .27, .012, .012, .02, .02, .02], [-.38, .29, .048, .048, .16, .12, .07], [-.32, .26, .02, .02, ...M]], 6),
    flat([[0, .20, -.16], [0, .44, -.06], [0, .38, .10], [0, .20, .14]], [.16, .15, .19], [0, 1, 2, 0, 2, 3]), flat([[.12, .06, -.24], [.34, .0, -.14], [.30, .0, .02], [.12, .05, -.06]], L, [0, 1, 2, 0, 2, 3]), flat([[-.12, .06, -.24], [-.34, .0, -.14], [-.30, .0, .02], [-.12, .05, -.06]], L, [0, 2, 1, 0, 3, 2])])
  const mesh = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, side: THREE.DoubleSide }), { key: 'skipper', vertex: 'transformed.x += sin(uTime*13. + float(gl_InstanceID)*3. - position.z*5.)*.10*smoothstep(-.1, .5, position.z)*instanceMatrix[1][1]*2.;' }), homes.length)
  mesh.frustumCulled = false; mesh.layers.set(1)
  const S = homes.map(([x, z]) => ({ hx: x, hz: z, x, z, y: 0, a: rand(0, 6), t: rand(1, 7), hop: 0, tx: x, tz: z, sx: x, sz: z, hide: 0, size: rand(.15, .21) })), ground = (x, z) => Math.max(terrain.heightAt(x, z), places.top(x, z).y)
  return { mesh, update(dt, pos) {
    S.forEach((o, i) => {
      o.t -= dt; const near = Math.hypot(pos.x - o.x, pos.z - o.z), lv = U.uLevel.value
      if (o.hop <= 0 && (o.t < 0 || (near < 1.7 && !o.hide))) { const away = near < 1.7, a = away ? Math.atan2(o.z - pos.z, o.x - pos.x) + rand(-.5, .5) : rand(0, 6.28), d = away ? .75 : rand(.12, .5); let x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (!away && Math.hypot(x - o.hx, z - o.hz) > 1.5) { x = o.hx + rand(-.4, .4); z = o.hz + rand(-.4, .4) } if (Math.abs(ground(x, z) - ground(o.x, o.z)) < .35) { o.sx = o.x; o.sz = o.z; o.tx = x; o.tz = z; o.hop = 1; o.hide = away ? 3 : 0 } o.t = away ? .4 : rand(3, 14) }
      if (o.hop > 0) { o.hop = Math.max(0, o.hop - dt * 3.1); const k = 1 - o.hop; o.x = o.sx + (o.tx - o.sx) * k; o.z = o.sz + (o.tz - o.sz) * k; const g_ = Math.atan2(-(o.tx - o.sx), -(o.tz - o.sz)); o.a += ang(g_ - o.a) * (1 - Math.exp(-14 * dt)); if (o.hop === 0 && lv > ground(o.x, o.z)) ring(o.x, o.z) }
      o.hide = Math.max(0, o.hide - dt); const gy = ground(o.x, o.z), up = Math.sin(o.hop * Math.PI) * .13, y = lv - gy > .06 ? lv - .055 : gy
      mesh.setMatrixAt(i, m.compose(p.set(o.x, y + up, o.z), q.setFromEuler(e.set(o.hop > 0 ? (o.hop - .5) * .9 : -.10, o.a, 0)), s.setScalar(o.size)))
    }); mesh.instanceMatrix.needsUpdate = true
  } }
}

// Moon jellies in the deeper basin, and now and then something larger that crosses the harbour floor.
export function createDeep(terrain, basin, count) {
  const N = 12, v = [0, .34, 0], c = [1, 1, 1], f = []; [[.24, .28], [.42, .12], [.48, -.06]].forEach(([r, y], j) => { for (let i = 0; i < N; i++) { const a = i / N * 6.2832; v.push(Math.cos(a) * r, y, Math.sin(a) * r); c.push(1 - j * .3, 0, 0) } }); for (let i = 0; i < N; i++) { const n = (i + 1) % N; f.push(0, 1 + n, 1 + i); for (let j = 0; j < 2; j++) f.push(1 + j * N + i, 1 + j * N + n, 1 + (j + 1) * N + i, 1 + j * N + n, 1 + (j + 1) * N + n, 1 + (j + 1) * N + i) }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4, k = v.length / 3; for (const [r, y, w] of [[.10, .10, .05], [.14, -.35, .035], [.12, -.85, .01]]) { v.push(Math.cos(a) * r - Math.sin(a) * w, y, Math.sin(a) * r + Math.cos(a) * w, Math.cos(a) * r + Math.sin(a) * w, y, Math.sin(a) * r - Math.cos(a) * w); c.push(.4, 1, 0, .4, 1, 0) } f.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4) }
  const jelly = new THREE.InstancedMesh(geom(v, f, c), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: 'attribute vec3 color; uniform float uTime; varying vec3 vC, vN; void main(){ vC = color; vN = normalize(normal); float a = uTime*1.7+float(gl_InstanceID)*2.4, b = sin(a)*.5+.5; vec3 t = position; if (color.g < .5) { t.xz *= 1.-.26*b*(1.-color.r*.7); t.y += .10*b*color.r; } else { t.x += sin(uTime*1.3+position.y*4.+float(gl_InstanceID))*.10*abs(position.y); } gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(t, 1.); }',
    fragmentShader: 'uniform vec3 uSky0, uSky2; varying vec3 vC, vN; void main(){ float r = vC.g > .5 ? .16 : .15+.34*pow(1.-abs(vN.y), 1.5)+.20*step(.86, vC.r); gl_FragColor = vec4(mix(uSky0, uSky2, .35)*1.05, r); }' }), count)
  jelly.frustumCulled = false; jelly.layers.set(1); jelly.renderOrder = 4
  const J = Array.from({ length: count }, () => { const b = pick(basin); return { x: b[0] + rand(-1.6, 1.6), z: b[1] + rand(-1.6, 1.6), o: rand(0, 9), d: rand(.32, .75), k: rand(.20, .34) } })
  // An eagle ray, seen mostly as a shadow over pale sand.
  const R = [.030, .034, .040], ray = new THREE.Mesh(geom([0, .05, -.62, .16, .07, -.45, -.16, .07, -.45, 1.02, 0, .10, -1.02, 0, .10, .20, .09, 0, -.20, .09, 0, .14, .04, .42, -.14, .04, .42, 0, .03, .52, .012, .02, 1.75, -.012, .02, 1.75], [0, 2, 1, 1, 2, 6, 1, 6, 5, 1, 5, 3, 2, 4, 6, 5, 7, 3, 6, 4, 8, 5, 6, 8, 5, 8, 7, 7, 8, 9, 7, 10, 11, 7, 11, 8], Array.from({ length: 12 }, () => R).flat()), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }), { key: 'ray', vertex: 'transformed.y += sin(uTime*2.1 - position.z*1.2)*.34*pow(abs(position.x), 1.5);' }))
  ray.frustumCulled = false; ray.layers.set(1); ray.visible = false; ray.rotation.order = 'YXZ'
  const group = new THREE.Group(); group.add(jelly, ray); let t = 16, k = 1, A = null, Bz = null
  return { group, ray, call() { t = 0 }, update(dt) {
    const time = U.uTime.value
    J.forEach((j, i) => { const x = j.x + Math.sin(time * .05 + j.o) * 1.3, z = j.z + Math.cos(time * .043 + j.o) * 1.3, bed = terrain.heightAt(x, z), y = Math.max(bed + .32, U.uLevel.value - j.d - .22 + Math.sin(time * .5 + j.o) * .08); jelly.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromEuler(e.set(Math.sin(time * .4 + j.o) * .3, j.o, 0)), s.setScalar(U.uLevel.value - bed > .55 ? j.k : 1e-5))) }); jelly.instanceMatrix.needsUpdate = true
    t -= dt; if (k >= 1 && t < 0) { const a = pick(basin), b = pick(basin.filter(o => Math.hypot(o[0] - a[0], o[1] - a[1]) > 4)) || a, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; A = [a[0] - dx / l * 7, a[1] - dz / l * 7]; Bz = [b[0] + dx / l * 7, b[1] + dz / l * 7]; k = 0; t = rand(45, 110) }
    if (k < 1) { const L = Math.hypot(Bz[0] - A[0], Bz[1] - A[1]); k = Math.min(1, k + dt * 1.05 / L); const c = Math.sin(k * 5) * 1.2, h = Math.atan2(-(Bz[0] - A[0]), -(Bz[1] - A[1])), x = A[0] + (Bz[0] - A[0]) * k + Math.cos(h) * c, z = A[1] + (Bz[1] - A[1]) * k - Math.sin(h) * c, bed = terrain.heightAt(x, z), deep = U.uLevel.value - bed; ray.visible = deep > .42; ray.position.set(x, bed + Math.min(.34, deep * .45), z); ray.rotation.set(0, h - Math.cos(k * 5) * .18, 0); ray.scale.setScalar(.62) } else ray.visible = false
  } }
}
