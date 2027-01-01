import * as THREE from 'three'
import { patch, U } from './shared.js'

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3()

// Steam, smoke, embers and small flames. All of it moves in the shader, so it costs one draw.
export function createVapour(steam, fires, low) {
  const at = [], seed = [], kind = [], add = (p, n, k) => { for (let i = 0; i < n; i++) { at.push(p[0], p[2], -p[1]); seed.push(Math.random(), Math.random(), i / n); kind.push(k) } }
  steam.forEach(p => add(p, low ? 4 : 7, 0)); fires.forEach(p => { add(p, low ? 9 : 16, 1); add(p, low ? 8 : 14, 2); add(p, low ? 8 : 12, 3) })
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 3)); geo.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1))
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { ...U, uPx: { value: 700 } },
    vertexShader: `attribute vec3 aSeed; attribute float aKind; uniform float uTime, uPx, uWind, uBlaze; varying float vK, vA; varying vec2 vS;
      void main(){ vK = aKind; vS = aSeed.xy; vec3 p = position; float rate = aKind < .5 ? .30 : aKind < 1.5 ? .15 : aKind < 2.5 ? .55 : 1.5, k = fract(uTime*rate*(.8+aSeed.x*.4)+aSeed.z), drift = .35+.4*sin(uTime*.4); float size;
        if (aKind < .5) { p += vec3(sin(k*5.+aSeed.x*9.)*.025 + k*k*.07*drift, k*.30, cos(k*4.+aSeed.y*9.)*.02); size = .035+k*.085; vA = smoothstep(0., .15, k)*(1.-k)*.30; }
        else if (aKind < 1.5) { p += vec3(sin(k*4.+aSeed.x*9.)*.10 + k*k*1.5*drift*uWind, .35+k*2.6, cos(k*3.+aSeed.y*9.)*.10 + k*k*.4); size = .14+k*.85; vA = smoothstep(0., .12, k)*(1.-k)*(1.-k)*.22; }
        else if (aKind < 2.5) { p += vec3((aSeed.x-.5)*.3+sin(k*9.+aSeed.y*9.)*.09+k*.3*drift, k*1.25, (aSeed.y-.5)*.3+cos(k*7.)*.07); size = .016; vA = (1.-k)*step(.45-.45*clamp(uBlaze-1., 0., 1.), fract(aSeed.x*7.+floor(uTime*rate+aSeed.z)*.37)); }
        else { p += vec3((aSeed.x-.5)*.22*(1.-k), k*.34*(.6+aSeed.y*.6)*mix(1., uBlaze, .8)-.02, (aSeed.y-.5)*.22*(1.-k)); size = .15*(1.-k*.65)*mix(1., uBlaze, .45); vA = smoothstep(0., .2, k)*(1.-k); }
        vec4 w = viewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*w; gl_PointSize = clamp(uPx*size/max(-w.z, .25), 1., 380.); }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSky0, uSky1; varying float vK, vA; varying vec2 vS;
      void main(){ vec2 c = gl_PointCoord-.5; float r = length(c)*2.; if (r > 1.) discard; float n = texture2D(uNoise, gl_PointCoord*.16+vS*3.+vec2(0., uTime*.012)).g, soft = smoothstep(1., .1, r)*smoothstep(.28, .62, n+(1.-r)*.25);
        if (vK < 1.5) { float a = soft*vA; gl_FragColor = vec4(mix(uSky0, uSky1, .5)*.85*a, a); }
        else if (vK < 2.5) gl_FragColor = vec4(vec3(1.9, .62, .10)*smoothstep(1., .2, r)*vA, 0.);
        else gl_FragColor = vec4(mix(vec3(1.0, .22, .03), vec3(1.5, .78, .22), smoothstep(.7, 0., r))*pow(1.-r, 1.6)*vA*1.15, 0.); }` })
  const mesh = new THREE.Points(geo, mat); mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 7
  return { mesh, update(px) { mat.uniforms.uPx.value = px } }
}

// Prints in the sand: a trail behind whoever walks, and older boot prints between the places Glen uses.
export function createPrints(terrain, places, trails, count) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), born = [], kinds = []
  const old = []; let side = 1
  for (const line of trails) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az), n = Math.floor(l / .66), h = Math.atan2(-(bx - ax), -(bz - az))
    for (let k = 0; k < n; k++) { side = -side; const t = (k + .5) / n, w = Math.sin(t * 9 + i) * .22, x = ax + (bx - ax) * t + Math.cos(h) * (side * .105 + w), z = az + (bz - az) * t - Math.sin(h) * (side * .105 + w); if (!places.top(x, z).name && terrain.heightAt(x, z) > .30) old.push([x, z, h + Math.random() * .2 - .1 + side * -.10]) }
  }
  const total = count + old.length, mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { ...U },
    vertexShader: 'attribute vec2 aInfo; varying vec2 vP, vI; varying vec3 vW; void main(){ vP = position.xz*2.; vI = aInfo; vec4 w = modelMatrix*instanceMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uTime; uniform sampler2D uNoise; varying vec2 vP, vI; varying vec3 vW;
      void main(){ float d; vec2 p = vP; if (vI.y < .5) { float sole = length((p-vec2(0., -.30))/vec2(.62, .56)), heel = length((p-vec2(0., .58))/vec2(.50, .34)); d = min(sole, heel); d += .12*step(.5, fract(p.y*4.5))*step(d, .8); } else { d = length(p/vec2(.7, .7)); }
        float age = vI.x < 0. ? .55 : 1.-smoothstep(14., 46., uTime-vI.x); float a = smoothstep(1., .72, d)*age*mix(.55, 1., texture2D(uNoise, vW.xz*3.).g)*smoothstep(26., 12., length(vW-cameraPosition)); float lip = smoothstep(.80, .95, d)*smoothstep(1.2, 1., d);
        gl_FragColor = vec4(mix(vec3(.030, .018, .012), vec3(.30, .22, .15), lip*.5), a*.46); }` }), total)
  const info = new THREE.InstancedBufferAttribute(new Float32Array(total * 2), 2); geo.setAttribute('aInfo', info); mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 1
  const put = (i, x, z, h, w, l, time, kind, up) => { const y = up ?? terrain.heightAt(x, z), sx = (terrain.heightAt(x + .15, z) - terrain.heightAt(x - .15, z)) / .3, sz = (terrain.heightAt(x, z + .15) - terrain.heightAt(x, z - .15)) / .3; q.setFromUnitVectors(v.set(0, 1, 0), s.set(-sx, 1, -sz).normalize()); const turn = new THREE.Quaternion().setFromEuler(e.set(0, h, 0)); q.multiply(turn); mesh.setMatrixAt(i, m.compose(v.set(x, y + .006, z), q, s.set(w, 1, l))); info.setXY(i, time, kind); mesh.instanceMatrix.needsUpdate = true; info.needsUpdate = true }
  for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); info.setXY(i, -999, 0) }
  old.forEach(([x, z, h], i) => put(count + i, x, z, h, .115, .29, -1, 0))
  let next = 0
  return { mesh, stamp(x, z, h, kind, up, fade = 1) { if (up === undefined && (terrain.heightAt(x, z) < U.uLevel.value + .02 || (terrain.maskAt(x, z)?.[1] ?? 1) > .6)) return; const small = kind === 'boot' ? [.115, .29, 0] : kind === 'dog' ? [.075, .085, 1] : [.085, .085, 1]; put(next, x, z, h, small[0], small[1], U.uTime.value - (up === undefined ? 0 : 12 + (1 - fade) * 14), small[2], up); next = (next + 1) % count } }
}

// A lost ball. It rolls when nudged and floats if it reaches the sea.
export function createBall(terrain, places, x, z) {
  const R = .05, mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 14), patch(new THREE.MeshStandardMaterial({ roughness: .75 }), { key: 'ball', vertexHead: 'varying vec3 vB;', vertex: 'vB = position;', head: 'varying vec3 vB;', color: 'vec3 b_ = normalize(vB); float s_ = step(.0, sin(atan(b_.z, b_.x)*3.)); diffuseColor.rgb = mix(vec3(.50, .11, .05), vec3(.58, .53, .43), s_)*mix(.65, 1.05, texture2D(uNoise, b_.xy*.5+b_.z).g);' }))
  mesh.position.set(x, terrain.heightAt(x, z) + R, z); mesh.castShadow = false; mesh.receiveShadow = true; const vel = new THREE.Vector3(), axis = new THREE.Vector3(), r = new THREE.Quaternion(); let vy = 0, adrift = 0
  // `held` is a function that says where the ball is while someone carries it.
  return { mesh, vel, held: null, get still() { return vel.lengthSq() < .3 && Math.abs(vy) < .6 }, get adrift() { return adrift },
    throw(v) { this.held = null; vel.set(v.x, 0, v.z); vy = v.y }, drop() { this.held = null; vel.set(0, 0, 0); vy = 0 },
    update(dt, movers, kicked) {
    const p = mesh.position
    if (this.held) { this.held(p, mesh.quaternion); return }
    for (const o of movers) { const dx = p.x - o.pos.x, dz = p.z - o.pos.z, d = Math.hypot(dx, dz), near = o.r + R; if (d < near && p.y - o.pos.y < .5 && d > .001) { const f = 1.2 + o.speed * 1.5; vel.x = dx / d * f; vel.z = dz / d * f; if (o.speed > 2.5) vy = 1.3; p.x = o.pos.x + dx / d * near; p.z = o.pos.z + dz / d * near; kicked?.() } }
    const land = places.top(p.x, p.z).y, sea = U.uLevel.value, afloat = sea - land > .05; adrift = afloat ? adrift + dt : 0
    // Left in the water, it finds its own way back to the beach.
    if (adrift > 7) { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1; vel.x += dx / l * .55 * dt; vel.z += dz / l * .55 * dt }
    const gx = (terrain.heightAt(p.x + .2, p.z) - terrain.heightAt(p.x - .2, p.z)) / .4, gz = (terrain.heightAt(p.x, p.z + .2) - terrain.heightAt(p.x, p.z - .2)) / .4
    if (Math.hypot(gx, gz) > .07 && !afloat) { vel.x -= gx * 3.2 * dt; vel.z -= gz * 3.2 * dt }
    vel.multiplyScalar(Math.exp(-(afloat ? 1.6 : 1.15) * dt)); if (vel.length() < .03) vel.set(0, 0, 0)
    const nx = p.x + vel.x * dt, nz = p.z + vel.z * dt, there = places.top(nx, nz).y; if (there > p.y - R + .12) { vel.multiplyScalar(-.4) } else { p.x = nx; p.z = nz }
    const rest = Math.max(places.top(p.x, p.z).y + R, afloat ? sea + R * .35 + Math.sin(U.uTime.value * 1.6) * .012 : -9); vy -= 8 * dt; p.y += vy * dt; if (p.y < rest) { p.y = THREE.MathUtils.damp(p.y, rest, 30, dt); if (p.y < rest - .02) p.y = rest; vy = vy < -1 ? -vy * .45 : 0 }
    const v_ = vel.length(); if (v_ > .01) { axis.set(vel.z, 0, -vel.x).normalize(); mesh.quaternion.premultiply(r.setFromAxisAngle(axis, v_ * dt / R)) }
  } }
}

// Small working demonstrations at the stations: water rising in the test vessels, and a line of light passing over the fragment.
export function createRigs(vessels, scan) {
  const group = new THREE.Group(), water = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(.10, .24, .21), roughness: .08, transparent: true, opacity: .42, depthWrite: false }), { key: 'vessel' })
  const cols = vessels.map(([x, y, z, r, h], i) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 20).translate(0, .5, 0), water); c.position.set(x, z, -y); c.scale.y = h * .3; c.renderOrder = 6; c.layers.set(1); group.add(c); return { c, h, i } })
  const line = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv-.5; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'uniform float k; varying vec2 v; void main(){ float r = length(v)*2.; gl_FragColor = vec4(vec3(1., .34, .12)*k*(smoothstep(1., .3, r)*.55 + smoothstep(.02, 0., abs(v.x))*.4*smoothstep(1., .8, r)), 1.); }' }))
  line.layers.set(1); line.renderOrder = 9; line.visible = false; if (scan) { line.position.set(scan[0], scan[2], -scan[1]); group.add(line) }
  let tide = 0, sweep = 0; const bell = (t, n) => THREE.MathUtils.smoothstep(t, 0, n * .4) * (1 - THREE.MathUtils.smoothstep(t, n * .62, n))
  return { group, get tide() { return tide > 0 }, get scan() { return sweep > 0 }, runTide() { tide = tide || 16 }, runScan() { sweep = sweep || 6 },
    update(dt) {
      if (tide > 0) tide = Math.max(0, tide - dt)
      cols.forEach(({ c, h, i }) => { const lag = Math.max(0, Math.min(16, 16 - tide - i * .8)); c.scale.y = h * (.30 + (tide > 0 ? .56 * bell(lag, 15) : 0) + Math.sin(U.uTime.value * .9 + i) * .004) })
      if (sweep > 0) { sweep = Math.max(0, sweep - dt); const t = 1 - sweep / 6; line.visible = sweep > 0; line.position.y = scan[2] - .42 + (.5 - .5 * Math.cos(t * Math.PI * 4)) * .86; line.material.uniforms.k.value = Math.min(1, t * 8, (1 - t) * 8) * (.8 + .2 * Math.sin(U.uTime.value * 40)) }
    } }
}

// The cat's bowl: a scoop that comes with the hand, dry food that falls out of it piece by piece, and a heap that goes down as the cat eats.
export function createFood(at) {
  const group = new THREE.Group(), N = 38; if (!at) return { group, scoop: null, update() {}, pour() {}, eat() {}, hold() {} }
  const base = new THREE.Vector3(at[0], at[2] - .12, -at[1]), grain = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0068, .0074, .0062, 7), patch(new THREE.MeshLambertMaterial({ color: new THREE.Color(.24, .115, .045) }), { key: 'plain' }), N)
  const tin = patch(new THREE.MeshLambertMaterial({ color: new THREE.Color(.40, .41, .40), side: THREE.DoubleSide }), { key: 'plain2' }), scoop = new THREE.Group(), bits = new THREE.InstancedMesh(grain.geometry, grain.material, 12)
  // A half-round tin with a flat back and a short handle, pointing along -z.
  scoop.add(new THREE.Mesh(new THREE.CylinderGeometry(.036, .031, .088, 16, 1, true, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), tin), new THREE.Mesh(new THREE.CircleGeometry(.031, 16, Math.PI, Math.PI).translate(0, 0, .044), tin), new THREE.Mesh(new THREE.CylinderGeometry(.0092, .0100, .122, 10).rotateX(Math.PI / 2).translate(0, -.010, .103), tin), bits)
  for (let i = 0; i < 12; i++) bits.setMatrixAt(i, m.compose(v.set(Math.sin(i * 2.4) * .016, -.018 + (i % 3) * .006, -.026 + i * .0045), q.setFromEuler(e.set(i, i * 2, 0)), s.setScalar(1)))
  scoop.visible = false; grain.frustumCulled = bits.frustumCulled = false; group.add(grain, scoop); group.traverse(o => o.layers.set(1))
  const G = Array.from({ length: N }, (_, i) => { const a = i * 2.39996, r = .052 * Math.sqrt(((i * 7) % N + .5) / N), high = Math.max(0, 1 - r / .05); return { i, home: new THREE.Vector3(base.x + Math.cos(a) * r, base.y + .017 + high * .013 * (i / N), base.z + Math.sin(a) * r), p: new THREE.Vector3(), from: new THREE.Vector3(), t: -1, down: false } })
  let left = 0, clock = -1, tick = null, eating = 0; const mouth = new THREE.Vector3(), none = new THREE.Matrix4().makeScale(0, 0, 0); for (const k of G) grain.setMatrixAt(k.i, none)
  return { group, scoop, get level() { return left },
    hold(p, quat, on, full) { scoop.visible = on; if (!on) return; scoop.position.copy(p); scoop.quaternion.copy(quat); bits.count = Math.round(12 * full); mouth.set(0, -.012, -.050).applyQuaternion(quat).add(p) },
    pour(hit) { clock = 0; tick = hit; left = 1; for (const k of G) { k.t = -1; k.down = false } }, eat() { eating = .1 },
    update(dt) {
      if (clock >= 0) clock += dt; if (eating > 0) { eating -= dt; left = Math.max(0, left - dt / 9) } let any = false
      for (const k of G) {
        if (clock >= 0 && k.t < 0 && clock > k.i / N * 1.35) { k.t = 0; k.from.copy(mouth); k.from.x += Math.sin(k.i * 5.1) * .010; k.from.z += Math.cos(k.i * 3.7) * .010 }
        if (k.t >= 0 && !k.down) { k.t += dt; const f = Math.min(1, k.t / .20); k.p.lerpVectors(k.from, k.home, f); k.p.y = k.from.y + (k.home.y - k.from.y) * f * f; if (f >= 1) { k.down = true; tick?.(k.i / N) } any = true }
        const shown = k.t >= 0 && (!k.down || k.i / N < left); grain.setMatrixAt(k.i, shown ? m.compose(k.down ? k.home : k.p, q.setFromEuler(e.set(k.i * 1.3 + (k.down ? 0 : k.t * 14), k.i * 2.1, k.i)), s.setScalar(1)) : none)
      }
      if (any || eating > 0 || clock >= 0) grain.instanceMatrix.needsUpdate = true; if (clock > 2.4) clock = -1
    } }
}
