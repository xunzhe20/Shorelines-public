import * as THREE from 'three'
import { patch, U, dull } from './shared.js'
import { createLegs } from './rig.js'

const { damp, clamp, smoothstep, lerp } = THREE.MathUtils, rand = (a, b) => a + Math.random() * (b - a), angle = a => Math.atan2(Math.sin(a), Math.cos(a))

// A wing in two parts, each a curved sheet with the ends of its feathers showing.
export function panel(span, root, tip, feathers, sweep) {
  const pos = [], idx = [], nx = feathers * 2, nz = 5
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const u = i / nx, v = j / nz, chord = lerp(root, tip, u ** 1.4), edge = v === 1 ? (i % 2 ? .018 : -.010) * (1 + u) : 0; pos.push(u * span, .034 * Math.sin(Math.PI * Math.min(1, v * 1.25)) * (1 - u * .45) - v * v * .012, -.055 * (1 - u * .4) + sweep * u * u + v * chord + edge) }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + nz + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}

// A white heron in the shallows. It stalks, waits, strikes, and moves to another pool when someone comes near.
export function createHeron(make, terrain, stops, hooks = {}) {
  const c = make({ key: 'egret' }), b = c.bones, S = 1.12; c.object.scale.setScalar(S); c.object.rotation.order = 'YXZ'
  const white = patch(dull({ color: new THREE.Color(.78, .77, .72), side: THREE.DoubleSide }), { key: 'egretwing', color: 'diffuseColor.rgb *= mix(.80, 1.08, texture2D(uNoise, vW.xz*3.).g);' }), inner = panel(.33, .205, .185, 6, -.03), outer = panel(.36, .185, .055, 7, .11)
  const wings = [1, -1].map(d => { const root = new THREE.Group(), a = new THREE.Mesh(inner, white), h = new THREE.Group(), o = new THREE.Mesh(outer, white); h.position.set(.33, 0, -.03); h.add(o); a.add(h); root.add(a); root.scale.x = d; root.position.set(d * .042, .055, -.055); for (const m of [a, o]) m.userData.noShadow = true; root.rotation.order = a.rotation.order = 'YZX'; b.body.add(root); return { root, a, h } })
  const legs = createLegs(c, [{ up: 'legL', low: 'shinL', end: 'toeL', way: -1, phase: [0, 0, 0] }, { up: 'legR', low: 'shinR', end: 'toeR', way: -1, phase: [.5, .5, .5] }], { size: .40, reach: .62, stayed: .70, lift: .34 })
  const pos = new THREE.Vector3(stops[0][0], 0, stops[0][1]), v = new THREE.Vector3(), curve = new THREE.CubicBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()), seat = (x, z) => { const p = stops[at]; return p[2] !== undefined && Math.hypot(p[0] - x, p[1] - z) < .5 ? p[2] : terrain.heightAt(x, z) }, ahead = new THREE.Vector3()
  let before = -1, roam = 5, at = 0, state = 'stand', t = 3, k = 0, len = 1, speed = 0, strike = -1, yaw = 1, rate = 0, goal = null, spread = 0, beat = 0, power = 0, tuck = 0, bank = 0, pitch = 0, crouch = 0, nod = 0, reachN = 0, px = 0, pz = 0, vx = 0, vz = 0, look = 0, lookTo = 0; pos.y = seat(pos.x, pos.z); px = pos.x; pz = pos.z
  const depth = (x, z) => U.uLevel.value - terrain.heightAt(x, z)
  const beak = new THREE.Vector3(); let prey = null, caught = 0, hold = 0
  // What it catches: a small silver fish, held across the bill, lifted, turned, and gone.
  const fish = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6).scale(.052, .019, .012), patch(dull({ color: new THREE.Color(.42, .46, .48) }), { key: 'plain' })), tail = new THREE.Mesh(new THREE.ConeGeometry(.020, .036, 4).rotateZ(-Math.PI / 2).scale(1, 1, .3).translate(-.060, 0, 0), fish.material); fish.add(tail); fish.visible = false; fish.layers.set(1); tail.layers.set(1)
  return { ...c, pos, legs, fish, dest: curve.v3, get state() { return state }, get hidden() { return state !== 'stand' }, get caught() { return caught > 0 }, go(i) { at = i; leave() }, head(v) { return b.head.getWorldPosition(v) },
    // Someone has sat down to watch: it stays, comes a few steps nearer, and goes for a fish.
    hunt(from) { prey = from && { from, t: 0, struck: false }; caught = 0; if (from) roam = Math.max(roam, 32) }, update(dt, player, gaze = 0) {
    t -= dt; roam -= dt; const near = Math.hypot(player.x - pos.x, player.z - pos.z), time = U.uTime.value; let want = 0, wish = 0
    if (state === 'stand' && (near < (prey ? 2.6 : 4.6) || stops[at][2] === undefined && depth(pos.x, pos.z) > .34)) { let best = -1; stops.forEach((s, i) => { const d = Math.hypot(s[0] - player.x, s[1] - player.z); if (i !== at && d > 11 && s[2] === undefined && depth(...s) > -.02 && depth(...s) < .27 && (best < 0 || Math.random() < .5)) best = i }); if (best >= 0) { at = best; leave() } }
    // It does not stay long. Every half minute or so it picks another place, most often one the visitor can see from where they stand.
    if (state === 'stand' && strike < 0 && roam < 0) {
      let best = -1, top = 0; stops.forEach((s, i) => { if (i === at || i === before) return; const dx = s[0] - player.x, dz = s[1] - player.z, d = Math.hypot(dx, dz), w = s[2] === undefined ? depth(s[0], s[1]) : .1; if (d < 6 || w < -.02 || w > .27) return; const seen = Math.cos(Math.atan2(-dx, -dz) - gaze), k = (1.4 + seen) * (d < 22 ? 1.5 : d < 32 ? .8 : .3) * rand(.6, 1.4); if (k > top) { top = k; best = i } })
      if (best >= 0) { before = at; at = best; leave() } else roam = 6
    }
    if (prey && state === 'stand') {
      prey.t += dt; if (prey.t > .3 && !prey.go) { prey.go = true; const dx = prey.from[0] - pos.x, dz = prey.from[1] - pos.z, d = Math.hypot(dx, dz), side = Math.random() < .5 ? .7 : -.7; for (const k of [1.3, .9, .6]) { const x = pos.x + (dx / d * Math.cos(side) - dz / d * Math.sin(side)) * k, z = pos.z + (dz / d * Math.cos(side) + dx / d * Math.sin(side)) * k, w = stops[at][2] === undefined ? depth(x, z) : 9; if (d > 4.4 && w > -.03 && w < .32) { goal = [x, z]; break } } t = 30 }
      if (!prey.struck && prey.t > .9 && (!goal || prey.t > 5)) { goal = null; prey.struck = true; strike = 0; t = 30 }
      if (prey.struck && strike > .98 && !caught) { caught = .001; hold = 0 }
    }
    if (caught > 0) { hold += dt; if (hold > 4.6) fish.visible = false }
    if (state === 'ready') {
      // It looks, sinks on its legs, opens its wings, and only then goes.
      const e = curve.getTangent(.05, v); wish = angle(Math.atan2(-e.x, -e.z) - yaw) * 6; if (t < 0) { state = 'fly'; k = 0; power = 1; speed = 1.2; hooks.fly?.(pos) }
    } else if (state === 'fly') {
      speed = damp(speed, k > .86 ? 2.2 : 6.2, k > .86 ? 1.9 : 1.3, dt); k = Math.min(1, k + dt * speed / len); curve.getPoint(k, pos); curve.getTangent(Math.min(1, k + .01), ahead); wish = angle(Math.atan2(-ahead.x, -ahead.z) - yaw) * 5
      pitch = damp(pitch, k > .86 ? .62 : clamp(ahead.y * .8, -.25, .5), 3.4, dt); power = damp(power, k < .25 ? 1 : k > .84 ? .95 : ahead.y > .05 ? .8 : .28 + .4 * Math.max(0, Math.sin(time * .9)), 3, dt)
      if (k >= 1) { state = 'stand'; t = 3; roam = rand(13, 27); crouch = .75; pos.copy(curve.v3); speed = .0; px = pos.x; pz = pos.z; vx = vz = 0; legs.jump() }
    } else {
      if (t < 0) { const r = Math.random(); lookTo = rand(-.9, .9); if (r < .5) { for (let i = 0; i < 6; i++) { const a = yaw + rand(-1.3, 1.3), d = rand(.7, 1.9), x = pos.x - Math.sin(a) * d, z = pos.z - Math.cos(a) * d, w = stops[at][2] === undefined ? depth(x, z) : 9; if (w > .01 && w < .36 && Math.hypot(x - stops[at][0], z - stops[at][1]) < 3) { goal = [x, z]; break } } t = rand(5, 9) } else if (r < .78) { strike = 0; t = rand(4, 7) } else t = rand(3, 7) }
      if (goal) { const dx = goal[0] - pos.x, dz = goal[1] - pos.z, d = Math.hypot(dx, dz), off = angle(Math.atan2(-dx, -dz) - yaw); if (d < .07) goal = null; else { wish = clamp(off * 2.4, -1.1, 1.1); want = Math.abs(off) > .8 ? 0 : (prey ? .36 : .22) * Math.min(1, d * 3) } }
      speed = damp(speed, want, 2.6, dt); pos.x -= Math.sin(yaw) * speed * dt; pos.z -= Math.cos(yaw) * speed * dt; pos.y = damp(pos.y, seat(pos.x, pos.z), 8, dt); pitch = damp(pitch, 0, 5, dt); power = damp(power, 0, 5, dt)
    }
    const f = state === 'fly', open = f || state === 'ready' && t < .45; rate = damp(rate, wish, 5, dt); yaw += rate * dt; bank = damp(bank, f ? clamp(-rate * .5, -.5, .5) : 0, 3, dt); vx = damp(vx, (pos.x - px) / Math.max(dt, .001), 10, dt); vz = damp(vz, (pos.z - pz) / Math.max(dt, .001), 10, dt); px = pos.x; pz = pos.z
    spread = damp(spread, open ? 1 : 0, open ? 7 : 3.4, dt); beat += dt * lerp(9, 15, power) * (f || spread > .5 ? 1 : 0); tuck = damp(tuck, f && k > .04 && k < .86 ? 1 : 0, k > .5 ? 4 : 3.8, dt); crouch = damp(crouch, state === 'ready' ? 1 : 0, state === 'ready' ? 5 : 4, dt); look = damp(look, f ? 0 : lookTo, 1.6, dt)
    const flap = Math.sin(beat) * lerp(.10, .62, power), lift = f ? -Math.sin(beat - .5) * .030 * power : 0
    c.object.position.copy(pos); c.object.position.y += lift; c.object.rotation.set(0, yaw, 0); if (!f) legs.step(dt, { x: pos.x, z: pos.z, y: pos.y, yaw, vx, vz, speed, rate, ground: seat })
    // A strike: draws back slowly, hits fast, and comes up again.
    if (strike >= 0) { strike += dt; if (strike > 2.1) strike = -1 } const draw = strike < 0 ? 0 : smoothstep(strike, 0, .8) * (1 - smoothstep(strike, .85, .95)), hit = strike < 0 ? 0 : smoothstep(strike, .85, .98) * (1 - smoothstep(strike, 1.15, 2.0)), st = clamp(speed * 4.5, 0, 1) * (f ? 0 : 1)
    if (hit > .9 && !nod) { nod = 1; hooks.splash?.(pos.x - Math.sin(yaw) * .32, pos.z - Math.cos(yaw) * .32) } else if (hit < .1) nod = 0
    b.body.position.y = c.rest.body.y - crouch * .10 - hit * .035 + Math.sin(time * 1.3) * .002; b.body.rotation.set((f ? pitch - .24 * tuck : -hit * .42 - crouch * .10), 0, f ? bank : 0)
    // While walking the head holds still over the water and then moves on, once for every step.
    const step = (legs.cycle * 2) % 1, glide = (smoothstep(step, .0, .35) - step) * st; reachN = damp(reachN, glide, 14, dt)
    b.neck.rotation.x = lerp(-hit * 1.10 + draw * .34 - reachN * .30 + Math.sin(time * .5) * .03, 1.18, tuck) + (f ? -pitch * .5 : 0); b.neck2.rotation.x = lerp(hit * .72 - draw * .50 + reachN * .42, -2.25, tuck); b.head.rotation.x = lerp(hit * .25 + draw * .18 - reachN * .10, 1.02, tuck) - (f ? pitch * .4 : 0); b.neck2.rotation.y = look * .35 * (1 - st); b.head.rotation.y = look * .5 * (1 - st)
    // With a fish in its bill it comes up, tosses its head back, and swallows.
    if (caught > 0 && hold < 5) { const up = smoothstep(hold, .5, 1.5) * (1 - smoothstep(hold, 3.6, 4.6)), toss = Math.exp(-(((hold - 2.7) / .22) ** 2)); b.neck.rotation.x += toss * .16; b.neck2.rotation.x += up * .16 + toss * .34; b.head.rotation.x += up * .22 + toss * .62 }
    c.object.updateMatrixWorld(true)
    if (caught > 0 && hold < 3.0) { fish.visible = true; b.head.localToWorld(beak.set(0, -.006, -.105)); fish.position.copy(beak); fish.quaternion.setFromEuler(new THREE.Euler(0, yaw, Math.sin(hold * 21) * .35 * Math.max(0, 1 - hold / 2.2))) } else fish.visible = false
    if (f) for (const s of ['L', 'R']) { b[`leg${s}`].rotation.set(lerp(.15, -1.52 - b.body.rotation.x, tuck) + Math.sin(beat - .8) * .035 * power * tuck, 0, (s === 'L' ? 1 : -1) * -.05 * tuck); b[`shin${s}`].rotation.x = lerp(-.30, -.02, tuck); b[`toe${s}`].rotation.x = lerp(.1, -1.50, tuck) } else legs.reach(() => b.body.rotation.x, 1.2)
    wings.forEach(({ root, a, h }) => {
      // Folded, the outer half lies back along the inner one and both lie along the body.
      const s = smoothstep(spread, 0, 1); root.visible = spread > .04; root.scale.y = root.scale.z = lerp(.35, 1, smoothstep(spread, .04, .5)); root.rotation.set(0, 0, 0); a.rotation.set(lerp(.5, -.05 + (f ? pitch * .3 : 0) + Math.cos(beat) * .16 * power, s), lerp(-1.42, -.06, s), lerp(-.10, .12 + flap, s)); h.rotation.set(0, lerp(2.7, -.10 - (1 - power) * .12, s), lerp(0, Math.sin(beat - 1.0) * lerp(.06, .55, power) - .05, s))
    }); c.sync?.()
  } }
  function leave() { state = 'ready'; t = .62; goal = null; strike = -1; const s = stops[at], to = new THREE.Vector3(s[0], s[2] ?? terrain.heightAt(s[0], s[1]), s[1]), d = to.clone().sub(pos); len = d.length(); const h = Math.min(5, 1.2 + len * .20); v.set(-d.z, 0, d.x).normalize().multiplyScalar(len * rand(-.22, .22)); curve.v0.copy(pos); curve.v3.copy(to); curve.v1.copy(pos).addScaledVector(d, .30).add(v).setY(pos.y + h); curve.v2.copy(pos).addScaledVector(d, .72).add(v).setY(to.y + h * .9)
    // Over whatever stands in the way, not through it.
    for (let n = 0; n < 6 && hooks.top; n++) { let hit = false; for (let i = 2; i < 19 && !hit; i++) { curve.getPoint(i / 20, ahead); hit = ahead.y < hooks.top(ahead.x, ahead.z) + .5 } if (!hit) break; curve.v1.y += 1.1; curve.v2.y += 1.1 } len = curve.getLength() }
}
