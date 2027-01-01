import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { patch, U, dull } from './shared.js'
import { ring } from './water.js'

const rand = (a, b) => a + Math.random() * (b - a)
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3()

// Leaves that come loose now and then, tumble down and settle on sand, puddles or the tide.
export function createLeaves(trees, terrain, puddles, count) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, 0, .05, .20, .5, 0, 0, 0, .05, -.20], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals()
  const mesh = new THREE.InstancedMesh(geo, patch(dull({ side: THREE.DoubleSide, roughness: .6 }), { key: 'leaf_fall' }), count)
  mesh.frustumCulled = false; mesh.layers.set(1); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const tint = [[.34, .21, .05], [.26, .12, .035], [.16, .19, .05], [.40, .29, .09]]
  const L = Array.from({ length: count }, (_, i) => { mesh.setColorAt(i, new THREE.Color(...tint[i % 4])); return { state: 'wait', t: i ? rand(0, 14) : 1.5, x: 0, y: -9, z: 0, size: rand(.10, .165), a: rand(0, 6), spin: rand(1.4, 3), k: 0 } })
  const gust = (x, z) => { const t = U.uTime.value * .32; return U.uWind.value * (.42 + .34 * Math.sin(t + x * .07 + z * .045) + .24 * Math.sin(t * 2.7 + x * .13 - z * .09)) }
  return { mesh, update(dt, pos) {
    L.forEach((l, i) => {
      l.t -= dt
      if (l.state === 'wait' && l.t < 0) {
        const near = trees.filter(t => Math.hypot(t[0] - pos.x, t[1] - pos.z) < 13), t = near[Math.floor(Math.random() * near.length)]
        if (!t) { l.t = rand(2, 6); return }
        // From the side of the crown that faces whoever is walking, where the leaves can be seen against the light.
        const dx = pos.x - t[0], dz = pos.z - t[1], away = Math.hypot(dx, dz) || 1, out = rand(.5, Math.min(4.6, away)); l.x = t[0] + dx / away * out + rand(-1.6, 1.6); l.z = t[1] + dz / away * out + rand(-1.6, 1.6); l.y = terrain.heightAt(l.x, l.z) + rand(3.4, 5.4); l.state = 'fall'; l.k = 0
      }
      if (l.state === 'fall') {
        l.k += dt * l.spin; const w = gust(l.x, l.z)
        l.x += (Math.sin(l.k * 1.3 + i) * .42 + w * .85) * dt; l.z += (Math.cos(l.k * 1.1 + i * 2) * .38 + w * .20) * dt; l.y -= (.52 + .26 * Math.sin(l.k * 2.6)) * dt
        const land = terrain.heightAt(l.x, l.z), pool = puddles.level(l.x, l.z), wet = Math.max(pool ?? -9, U.uLevel.value), floor = Math.max(land, wet)
        if (l.y < floor + .012) { l.y = floor + .010; l.state = wet > land ? (pool ? 'pool' : 'float') : 'rest'; l.t = rand(6, 18); if (wet > land) ring(l.x, l.z) }
      } else if (l.state === 'float') { const w = gust(l.x, l.z); l.x += (.05 + w * .07) * dt; l.z -= .03 * dt; l.y = U.uLevel.value + .010; l.a += dt * .12; if (terrain.heightAt(l.x, l.z) > l.y) l.state = 'rest' }
      if (l.state !== 'wait' && l.state !== 'fall' && l.t < 0) { l.state = 'wait'; l.t = rand(.5, 9); l.y = -9 }
      const f = l.state === 'fall', fade = l.state === 'wait' ? 0 : f ? 1 : Math.min(1, l.t)
      e.set(f ? Math.sin(l.k * 2.6) * 1.1 : .06, l.a + (f ? l.k * .7 : 0), f ? Math.cos(l.k * 1.9) * .9 : .05)
      mesh.setMatrixAt(i, m.compose(p.set(l.x, l.y, l.z), q.setFromEuler(e), s.setScalar(l.size * fade + 1e-5)))
    })
    mesh.instanceMatrix.needsUpdate = true
  } }
}

// Fiddler crabs on the exposed mud. They feed, stop when something comes close, and slip into their burrows.
export function createCrabs(terrain, blocked, stone) {
  const homes = stone ? stone.homes : [], centre = stone ? stone.homes[0] : [1.7, -10.4], land = stone ? stone.at : terrain.heightAt
  if (!stone) for (let k = 0; k < 900 && homes.length < 9; k++) {
    const x = .2 + (k * .7549 % 1) * 5, y = 9.9 + (k * .5698 % 1) * 2.5, h = terrain.heightAt(x, -y), mk = terrain.maskAt(x, -y)
    if (h < .30 || h > .60 || !mk || blocked(x, -y) || homes.some(o => Math.hypot(o[0] - x, o[1] + y) < .62)) continue
    homes.push([x, -y])
  }
  const tone = (g, c, leg = 0, side = 0) => { g = g.index ? g.toNonIndexed() : g; const k = g.getAttribute('position').count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: k }, () => c).flat(), 3)); g.setAttribute('aLeg', new THREE.Float32BufferAttribute(Array.from({ length: k }, () => [leg, side]).flat(), 2)); g.deleteAttribute('uv'); return g }
  // Claws hang on jointed arms from the front corners of the shell. The big one swings from its own shoulder.
  const parts = [], shell = [.085, .075, .055], limb = [.20, .10, .05], claw = [.62, .27, .08], V = (x, y, z) => new THREE.Vector3(x, y, z)
  const bar = (a, b, r0, r1, n = 5) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length() * 1.06, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2) }
  parts.push(tone(new THREE.SphereGeometry(.5, 12, 8).scale(1.0, .42, .72).translate(0, .36, 0), shell))
  for (const x of [-.17, .17]) { parts.push(tone(bar(V(x, .48, .24), V(x * 1.1, .70, .28), .03, .022, 4), limb)); parts.push(tone(new THREE.SphereGeometry(.05, 6, 5).translate(x * 1.1, .73, .285), [.02, .02, .02])) }
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = .16 - i * .22, hip = V(sd * .36, .36, z * .8), knee = V(sd * .74, .56, z * 1.35), toe = V(sd * .98, .0, z * 1.7)
    parts.push(tone(bar(hip, knee, .05, .036, 4), limb, 1 + i, sd), tone(bar(knee, toe, .036, .010, 4), limb, 1 + i, sd))
  }
  const S = V(.34, .34, .24), E = V(.56, .36, .44), W = V(.46, .40, .56)
  parts.push(tone(bar(S, E, .060, .055), limb, 9, 1), tone(bar(E, W, .058, .070), limb, 9, 1), tone(new THREE.SphereGeometry(1, 9, 6).scale(.235, .135, .105).translate(.30, .40, .60), claw, 9, 1))
  parts.push(tone(bar(V(.14, .47, .61), V(-.20, .43, .66), .055, .012, 5), claw, 9, 1), tone(bar(V(.14, .34, .61), V(-.18, .37, .66), .060, .012, 5), claw, 9, 1))
  parts.push(tone(bar(V(-.34, .34, .24), V(-.48, .34, .42), .045, .036, 4), limb), tone(bar(V(-.48, .34, .42), V(-.32, .32, .52), .045, .012, 4), limb))
  const geo = mergeGeometries(parts), n = homes.length, go = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); go.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aGo', go)
  const mesh = new THREE.InstancedMesh(geo, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45 }), {
    key: 'crab', vertexHead: 'attribute vec2 aLeg; attribute vec3 aGo;',
    vertex: `if (aLeg.x > .5 && aLeg.x < 8.) { float k_ = aGo.x*9. + aLeg.x*2.1 + aLeg.y; transformed.y += max(0., sin(k_))*.10*aGo.y; transformed.x += cos(k_)*.10*aGo.y; transformed.z += sin(k_*.5)*.03*aGo.y; }
      if (aLeg.x > 8.) { float a_ = -aGo.z*.95, c_ = cos(a_), s_ = sin(a_); vec3 o_ = vec3(.34, .34, .24), r_ = transformed-o_; transformed = o_ + vec3(r_.x, r_.y*c_-r_.z*s_, r_.y*s_+r_.z*c_); }`
  }), n)
  mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), patch(dull({ color: 0x050403, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 }), { key: 'burrow' }), n); holes.layers.set(1)
  const C = homes.map(([x, z], i) => { holes.setMatrixAt(i, m.compose(p.set(x, land(x, z) + .012, z), q.identity(), s.set(.055, 1, .045))); return { hx: x, hz: z, x: x + .2, z: z + .1, tx: x + .3, tz: z, a: rand(0, 6), state: 'feed', t: rand(0, 3), k: 0, v: 0, wave: 0, sink: 0, notice: rand(2.3, 3.1), flee: rand(1.5, 2.1) } })
  const group = new THREE.Group(); group.add(mesh, holes)
  let clock = 0
  return { group, homes, states: () => C.map(c => c.state), update(dt, pos) {
    if (!n || Math.hypot(pos.x - centre[0], pos.z - centre[1]) > 24) { mesh.visible = false; return } mesh.visible = true
    clock += dt; const think = clock > .12; if (think) clock = 0
    C.forEach((c, i) => {
      const far = Math.hypot(pos.x - c.x, pos.z - c.z), flood = !stone && U.uLevel.value > terrain.heightAt(c.hx, c.hz) - .02
      c.t -= dt
      if (think) {
        if (c.state !== 'hide' && (far < c.flee || flood)) c.state = 'run'
        else if (c.state === 'feed' && far < c.notice) c.state = 'still'
        else if (c.state === 'still' && far > c.notice + .3) { c.state = 'feed'; c.t = rand(.5, 2) }
        else if (c.state === 'feed' && c.t < 0) { const r = Math.random(); if (r < .5) { const a = rand(0, 6.28), d = rand(.12, .62); c.tx = c.hx + Math.cos(a) * d; c.tz = c.hz + Math.sin(a) * d } c.wave = r > .8 ? 1.6 : 0; c.t = rand(1.4, 5) }
        if (c.state === 'hide' && c.t < 0 && far > c.notice + .5 && !flood) { c.state = 'feed'; c.t = rand(1, 3); c.tx = c.hx + rand(-.3, .3); c.tz = c.hz + rand(-.3, .3) }
      }
      const run = c.state === 'run', gx = run ? c.hx : c.tx, gz = run ? c.hz : c.tz, d = Math.hypot(gx - c.x, gz - c.z)
      const want = c.state === 'still' || c.state === 'hide' ? 0 : d < .02 ? 0 : run ? 1.15 : .16
      c.v = THREE.MathUtils.damp(c.v, want, 14, dt)
      if (d > .004 && c.v > .003) { const st = Math.min(d, c.v * dt); c.x += (gx - c.x) / d * st; c.z += (gz - c.z) / d * st; const a = Math.atan2(-(gz - c.z), gx - c.x), t = Math.atan2(Math.sin(a - c.a), Math.cos(a - c.a)); c.a += t * (1 - Math.exp(-9 * dt)) }
      if (run && d < .03) { c.state = 'hide'; c.t = rand(5, 11) }
      c.sink = THREE.MathUtils.damp(c.sink, c.state === 'hide' ? 1 : 0, c.state === 'hide' ? 12 : 3, dt)
      c.k += c.v * dt * 5; c.wave = Math.max(0, c.wave - dt)
      go.setXYZ(i, c.k, Math.min(1, c.v * 6), c.wave > 0 ? Math.max(0, Math.sin(c.wave * 7.8)) : 0)
      mesh.setMatrixAt(i, m.compose(p.set(c.x, land(c.x, c.z) - c.sink * .10, c.z), q.setFromEuler(e.set(0, c.a, 0)), s.setScalar(.125 * (1 - c.sink * .7))))
    })
    go.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true
  } }
}

// Two or three birds far out, now and then.
export function createBirds() {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .22, 0, 0, -.30, .62, .05, 0, 0, 0, .22, 0, 0, -.30, -.62, .05, 0, .62, .05, .02, .62, .05, -.16, 1.2, 0, -.12, -.62, .05, .02, -.62, .05, -.16, -1.2, 0, -.12], 3))
  g.setIndex([0, 1, 2, 3, 5, 4, 6, 7, 8, 9, 11, 10]); g.computeVertexNormals()
  const mesh = new THREE.InstancedMesh(g, patch(dull({ color: 0x1c1d1a, side: THREE.DoubleSide, roughness: 1 }), { key: 'bird', vertex: 'float b_ = uTime*5.2 + float(gl_InstanceID)*1.7; transformed.y += sin(b_)*abs(position.x)*.55*smoothstep(-.6, .4, sin(uTime*.7 + float(gl_InstanceID)));' }), 3)
  mesh.frustumCulled = false; mesh.layers.set(1); mesh.visible = false
  let t = 14, go = null
  // `up` sends them off the water, a little way out.
  return { mesh, up(x, z) { go = { x, z, y: 2.4, v: 6.5, dz: -.12, z0: x, vy: 1.5 } }, update(dt) {
    t -= dt
    if (!go && t < 0) go = { x: -30, z: rand(-96, -70), y: rand(11, 19), v: rand(6, 8), dz: rand(-.25, -.05) }
    mesh.visible = !!go; if (!go) return
    go.x += go.v * dt; if (go.vy) { go.y += go.vy * dt; go.vy = Math.max(0, go.vy - dt * .16) }
    for (let i = 0; i < 3; i++) mesh.setMatrixAt(i, m.compose(p.set(go.x - i * 2.8, go.y - i * .5 + Math.sin(U.uTime.value * .6 + i) * .4, go.z + go.dz * (go.x - (go.z0 || 0)) + (i - 1) * 2.4), q.setFromEuler(e.set(0, Math.PI / 2 - .2, 0)), s.setScalar(.95)))
    mesh.instanceMatrix.needsUpdate = true
    if (go.x > 120) { go = null; t = rand(35, 90) }
  } }
}

// Fish: loose groups over the pale silt. They part around anyone wading in and close up again behind them.
export function createFish(terrain, spots, per) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.5, .10, .02, -.18, -.10, .02, -.18, 0, .10, -.10, 0, -.07, -.10, 0, .02, .30, 0, .13, .52, 0, -.10, .52], 3))
  geo.setIndex([0, 3, 1, 0, 2, 3, 0, 1, 4, 0, 4, 2, 3, 5, 1, 3, 2, 5, 4, 1, 5, 4, 5, 2, 5, 6, 7, 5, 7, 6]); geo.computeVertexNormals()
  const n = spots.length * per, mesh = new THREE.InstancedMesh(geo, patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(.055, .062, .058), roughness: .5, side: THREE.DoubleSide }), { key: 'fish', vertex: 'transformed.x += sin(uTime*9. + float(gl_InstanceID)*2.1 - position.z*5.)*.07*smoothstep(-.45, .5, position.z);' }), n)
  mesh.frustumCulled = false; mesh.layers.set(1); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const F = Array.from({ length: n }, (_, i) => { const c = spots[Math.floor(i / per)]; return { c, x: c[0] + rand(-1, 1), z: c[1] + rand(-1, 1), vx: rand(-.2, .2), vz: rand(-.2, .2), o: rand(0, 6.28), r: rand(.5, 1.7), size: rand(.15, .26), a: 0 } })
  return { mesh, spots, update(dt, pos, others = []) {
    const t = U.uTime.value
    F.forEach((f, i) => {
      const cx = f.c[0] + Math.cos(t * .05 + f.c[0]) * 1.4, cz = f.c[1] + Math.sin(t * .063 + f.c[1]) * 1.6, w = t * .22 + f.o * .4
      let ax = (cx + Math.cos(w + f.o) * f.r - f.x) * .35, az = (cz + Math.sin(w * 1.1 + f.o) * f.r - f.z) * .35
      for (const o of [pos, ...others]) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz); if (d < 1.7) { ax += dx / Math.max(d, .1) * (1.7 - d) * 7; az += dz / Math.max(d, .1) * (1.7 - d) * 7 } }
      f.vx = THREE.MathUtils.damp(f.vx + ax * dt, 0, .9, dt); f.vz = THREE.MathUtils.damp(f.vz + az * dt, 0, .9, dt); const v = Math.hypot(f.vx, f.vz), k = v > 1.1 ? 1.1 / v : 1
      // Turn back before the water gets too thin to hide in.
      const nx = f.x + f.vx * k * dt, nz = f.z + f.vz * k * dt, depth = U.uLevel.value - terrain.heightAt(nx, nz)
      if (depth > .13) { f.x = nx; f.z = nz } else { f.vx = (cx - f.x) * .25; f.vz = (cz - f.z) * .25; f.x += f.vx * dt; f.z += f.vz * dt }
      if (v > .02) { const g = Math.atan2(-f.vx, -f.vz); f.a += Math.atan2(Math.sin(g - f.a), Math.cos(g - f.a)) * (1 - Math.exp(-5 * dt)) }
      const bed = terrain.heightAt(f.x, f.z), wet = U.uLevel.value - bed
      mesh.setMatrixAt(i, m.compose(p.set(f.x, bed + Math.min(.10 + f.r * .04, wet * .55), f.z), q.setFromEuler(e.set(0, f.a, 0)), s.setScalar(wet > .10 ? f.size : 1e-5)))
    }); mesh.instanceMatrix.needsUpdate = true
  } }
}

// Butterflies among the planters and vines, and a dragonfly or two over the puddles.
export function createFlutter(terrain, flowers, pools, count) {
  const wing = new THREE.BufferGeometry()
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.42, .62, 0, -.60, .74, 0, -.12, .10, 0, .06, .52, 0, .44, .14, 0, .52, 0, 0, -.42, -.62, 0, -.60, -.74, 0, -.12, -.10, 0, .06, -.52, 0, .44, -.14, 0, .52, .035, .02, -.5, -.035, .02, -.5, 0, .05, .5], 3))
  wing.setIndex([0, 2, 1, 0, 3, 2, 3, 4, 2, 3, 5, 4, 6, 7, 8, 6, 8, 9, 9, 8, 10, 9, 10, 11, 12, 13, 14]); wing.computeVertexNormals()
  const total = count + pools.length, mesh = new THREE.InstancedMesh(wing, patch(dull({ side: THREE.DoubleSide, roughness: .8 }), {
    key: 'flutter', vertexHead: 'attribute float aBeat; varying vec2 vWing;', vertex: '{ vWing = position.xz; float b_ = aBeat > 20. ? sin(uTime*aBeat*3.)*.5 : sin(uTime*aBeat + float(gl_InstanceID))*.85 + .35; float x_ = abs(position.x); transformed.y += x_*sin(b_); transformed.x = position.x*cos(b_)*(aBeat > 20. ? 1.35 : 1.); if (aBeat > 20.) transformed.z = position.x == 0. || abs(position.x) < .04 ? position.z*2.2 : position.z*.34; }',
    head: 'varying vec2 vWing;', color: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .022, .018), smoothstep(.52, .70, length(vWing)) + step(abs(vWing.x), .035));' }), total)
  const beat = new THREE.InstancedBufferAttribute(new Float32Array(total), 1); wing.setAttribute('aBeat', beat); mesh.frustumCulled = false; mesh.layers.set(1); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const tint = [[.62, .50, .16], [.60, .57, .48], [.55, .24, .07], [.20, .32, .48]]
  const B = Array.from({ length: total }, (_, i) => { const dragon = i >= count, at = dragon ? pools[i - count] : flowers[i % flowers.length]; mesh.setColorAt(i, dragon ? new THREE.Color(.36, .10, .05) : new THREE.Color(...tint[i % 4])); return { dragon, at, x: at[0], z: at[1], y: 1, tx: at[0], ty: 1, tz: at[1], t: rand(0, 3), a: rand(0, 6), rest: false, size: dragon ? .055 : rand(.040, .060), o: rand(0, 9) } })
  return { mesh, update(dt, pos, out) {
    mesh.visible = out > .05; if (!mesh.visible) return
    const t = U.uTime.value
    B.forEach((b, i) => {
      b.t -= dt; const scare = Math.hypot(pos.x - b.x, pos.z - b.z) < 1.1
      if (b.t < 0 || (scare && b.rest)) {
        const home = b.dragon ? b.at : flowers[Math.floor(Math.random() * flowers.length)]; if (!b.dragon && Math.hypot(home[0] - b.at[0], home[1] - b.at[1]) < 9) b.at = home
        b.rest = !scare && !b.dragon && Math.random() < .3; const r = b.dragon ? 1.7 : b.rest ? .35 : 1.3, a = rand(0, 6.28); b.tx = b.at[0] + Math.cos(a) * r; b.tz = b.at[1] + Math.sin(a) * r; b.ty = b.at[2] + (b.dragon ? rand(.35, .8) : b.rest ? .05 : rand(.15, .95)); b.t = b.dragon ? rand(.8, 2.6) : b.rest ? rand(3, 7) : rand(1.2, 3.4)
      }
      const k = 1 - Math.exp(-(b.dragon ? 6 : 1.1) * dt), w = b.rest ? 0 : 1, ox = b.x, oz = b.z
      b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k; b.z += (b.tz - b.z) * k
      const jx = w * (b.dragon ? .02 : .16) * Math.sin(t * 2.7 + b.o * 3), jz = w * (b.dragon ? .02 : .16) * Math.cos(t * 2.1 + b.o), jy = w * (b.dragon ? .02 : .11) * Math.sin(t * 5.3 + b.o)
      if (Math.hypot(b.x - ox, b.z - oz) > .001) { const g = Math.atan2(-(b.x - ox), -(b.z - oz)); b.a += Math.atan2(Math.sin(g - b.a), Math.cos(g - b.a)) * (1 - Math.exp(-6 * dt)) }
      beat.setX(i, b.dragon ? 24 : b.rest ? 1.1 : 13); mesh.setMatrixAt(i, m.compose(p.set(b.x + jx, b.y + jy, b.z + jz), q.setFromEuler(e.set(b.rest ? .3 : 0, b.a, 0)), s.setScalar(b.size)))
    }); mesh.instanceMatrix.needsUpdate = true; beat.needsUpdate = true
  } }
}

// Fireflies at the forest edge. They fade in as the light goes.
export function createFireflies(terrain, edgeSpots, count) {
  const at = [], seed = []
  for (let i = 0; i < count; i++) { const c = edgeSpots[i % edgeSpots.length], k = rand(1.5, 5) / Math.hypot(c[0] - 1, c[1]), x = c[0] - (c[0] - 1) * k + rand(-1.4, 1.4), z = c[1] - c[1] * k + rand(-1.4, 1.4); at.push(x, terrain.heightAt(x, z) + rand(.35, 2.2), z); seed.push(rand(0, 1), rand(0, 1)) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 2))
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uOut: { value: 0 }, uPx: { value: 700 } },
    vertexShader: `attribute vec2 aSeed; uniform float uTime, uOut, uPx; varying float vL; void main(){ float t = uTime*(.16+aSeed.x*.14)+aSeed.y*60.; vec3 p = position + vec3(sin(t*1.3)*1.1+sin(t*3.1)*.3, sin(t*1.9+aSeed.x*9.)*.35, cos(t*1.1)*1.1+cos(t*2.7)*.3);
      float k = fract(uTime*(.16+aSeed.y*.10)+aSeed.x*7.); vL = smoothstep(0., .10, k)*smoothstep(.46, .16, k)*uOut; vec4 v = viewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*v; gl_PointSize = clamp(uPx*.115/max(-v.z, .4), 2., 46.); }`,
    fragmentShader: 'varying float vL; void main(){ float r = length(gl_PointCoord-.5)*2.; float g = exp(-r*r*26.)*2.6 + exp(-r*r*4.5)*.34*smoothstep(1., .6, r); gl_FragColor = vec4(vec3(.72, .92, .22)*g*vL, 1.); }' })
  const mesh = new THREE.Points(geo, mat); mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 8
  return { mesh, update(dt, out, px) { mat.uniforms.uOut.value = THREE.MathUtils.damp(mat.uniforms.uOut.value, out, 1, dt); mat.uniforms.uPx.value = px; mesh.visible = mat.uniforms.uOut.value > .02 } }
}
