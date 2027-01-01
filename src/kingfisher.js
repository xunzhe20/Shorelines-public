import * as THREE from 'three'
import { patch, U, dull } from './shared.js'
import { ring } from './water.js'
import { panel } from './heron.js'

const { damp, clamp, smoothstep, lerp } = THREE.MathUtils, rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], angle = a => Math.atan2(Math.sin(a), Math.cos(a))

// Collared kingfishers. They sit and wait, look down with one eye and then the other, drop on something in the shallows, and take it back to a perch to beat it on the stone.
export function createKingfishers(make, perches, count, terrain, hooks = {}) {
  const S = 1.12, group = new THREE.Group(), blue = patch(dull({ vertexColors: true, side: THREE.DoubleSide }), { key: 'kingwing' }), paint = g => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = clamp((p.getZ(i) + .03) / .09, 0, 1), k = .85 + .3 * ((i * 37) % 7) / 7; c.set([lerp(.006, .010, v) * k, lerp(.20, .085, v) * k, lerp(.30, .24, v) * k], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g }
  const inner = paint(panel(.33, .205, .19, 5, -.02).scale(.20, .22, .24)), outer = paint(panel(.36, .185, .08, 6, .09).scale(.22, .20, .24)), at = i => perches[i]
  const prey = new THREE.BufferGeometry().setFromPoints([]), catchGeo = new THREE.SphereGeometry(1, 7, 5).scale(.028, .008, .007), silver = patch(dull({ color: new THREE.Color(.42, .44, .40) }), { key: 'catch' }); prey.dispose()
  const birds = Array.from({ length: count }, (_, i) => {
    const c = make({ key: 'king', fur: true }), o = c.object, b = c.bones; o.scale.setScalar(S); o.rotation.order = 'YXZ'; o.traverse(q => q.layers.set(1)); group.add(o)
    const wings = [1, -1].map(d => { const root = new THREE.Group(), a = new THREE.Mesh(inner, blue), h = new THREE.Group(), e = new THREE.Mesh(outer, blue); h.position.set(.066, 0, -.004); h.add(e); a.add(h); root.add(a); root.scale.x = d; root.position.set(d * .026, .020, -.022); root.traverse(q => q.layers.set(1)); b.body.add(root); return { root, a, h } })
    const fish = new THREE.Mesh(catchGeo, silver); fish.layers.set(1); fish.visible = false; b.head.add(fish); fish.position.set(0, -.004, -.095); const p = i * 3 % perches.length; o.position.set(...at(p))
    return { c, o, b, wings, fish, at: p, state: 'sit', t: rand(3, 9), k: 0, len: 1, yaw: rand(0, 6), look: 0, lookTo: 0, dip: 0, dipTo: 0, beat: 0, spread: 0, pitch: 0, bank: 0, curve: new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()), back: 0, blow: 0, cock: 0 }
  }), v = new THREE.Vector3()
  const fly = (b, to, lift, next) => { b.curve.v0.copy(b.o.position); b.curve.v2.copy(to); b.curve.v1.copy(b.o.position).add(to).multiplyScalar(.5); b.curve.v1.y += lift; b.len = Math.max(.6, b.curve.getLength()); b.k = 0; b.state = next }
  const free = (b, pos, least = 4) => perches.map((_, j) => j).filter(j => j !== b.at && !birds.some(c => c.at === j) && Math.hypot(pos.x - at(j)[0], pos.z - at(j)[2]) > least)
  // A spot of shallow water that can be reached from a perch.
  const pool = P => { for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), d = rand(1.2, 4.6), x = P[0] + Math.cos(a) * d, z = P[2] + Math.sin(a) * d, w = U.uLevel.value - terrain.heightAt(x, z); if (w > .12 && w < .9 && !(hooks.blocked?.(x, z))) return v.set(x, U.uLevel.value - .03, z).clone() } return null }
  // Someone is looking through the camera at one perch: a bird comes to it, sits side-on, fishes from it, and stays a good while.
  let call = null
  const visit = (perch, side) => { call = perch === null ? null : { perch, side, wait: 1.3, stay: 0 }; if (call) for (const b of birds) if (b.at === perch && b.state === 'sit') { call.wait = 0; b.t = Math.max(b.t, 9) } }
  // Something else wants the place.
  const shoo = (x, z, r = 2) => { for (const b of birds) if (b.state === 'sit' && Math.hypot(at(b.at)[0] - x, at(b.at)[2] - z) < r) { const l = free(b, { x, z }, r); if (l.length) { b.at = pick(l); fly(b, v.set(...at(b.at)), -.35, 'go'); hooks.fly?.(b.o.position); hooks.call?.(b.o.position) } b.t = rand(20, 30) } }
  return { group, birds, visit, shoo, update(dt, pos, night) {
    const time = U.uTime.value
    if (call) {
      const on = birds.find(b => b.at === call.perch); if (on) call.stay += dt; else if ((call.wait -= dt) < 0) {
        const P = at(call.perch), b = birds.filter(b => b.state === 'sit' && b.blow <= 0).sort((a, c) => a.o.position.distanceToSquared(v.set(...P)) - c.o.position.distanceToSquared(v))[0]
        if (b) { b.at = call.perch; fly(b, new THREE.Vector3(...P), .5, 'go'); b.t = rand(9, 13); call.wait = rand(5, 9); hooks.fly?.(b.o.position); hooks.call?.(b.o.position) }
      }
    }
    birds.forEach((b, i) => {
      const o = b.o; b.t -= dt; let spread = 0, pitch = -.06, bank = 0
      if (b.state === 'sit') {
        const P = at(b.at), near = Math.hypot(pos.x - P[0], pos.y + 1 - P[1], pos.z - P[2]); o.position.set(...P)
        // Two quick looks, sometimes a long one down.
        if (call && b.at === call.perch) b.yaw += angle(call.side - b.yaw) * (1 - Math.exp(-3 * dt))
        if (Math.random() < dt * .8) { b.lookTo = rand(-1.4, 1.4); b.dipTo = Math.random() < .4 ? -.55 : rand(-.1, .15) }
        if (b.blow > 0) { b.blow -= dt; const hit = Math.sin(b.blow * 9); b.dipTo = -.35 - .5 * Math.max(0, hit); b.lookTo = Math.sin(b.blow * 4.5) > 0 ? .7 : -.7; if (b.blow <= 0) { b.fish.visible = false; b.dipTo = .35; b.t = rand(6, 14) } }
        else if (near < (call ? 1.6 : 2.4) || b.t < 0 && Math.random() < (call && b.at === call.perch && call.stay < 45 ? 0 : .5)) { const l = free(b, pos); if (l.length) { b.at = pick(l); fly(b, v.set(...at(b.at)), -.35, 'go'); hooks.fly?.(o.position); hooks.call?.(o.position) } b.t = rand(9, 26) }
        else if (b.t < 0) { const w = !night && pool(P); if (w) { b.back = b.at; fly(b, w, .55, 'drop'); hooks.dive?.(b) } b.t = rand(10, 22) }
      } else {
        const drop = b.state === 'drop'; b.k = Math.min(1, b.k + dt * (drop ? lerp(2.2, 8.5, b.k) : 6.4 * smoothstep(b.k, -.12, .2) * (b.k > .82 ? .55 : 1)) / b.len); b.curve.getPoint(b.k, o.position); b.curve.getTangent(Math.min(.999, b.k + .02), v); const g = Math.atan2(-v.x, -v.z), off = angle(g - b.yaw); b.yaw += off * (1 - Math.exp(-9 * dt)); bank = clamp(-off * 1.4, -.8, .8)
        pitch = drop ? Math.atan2(v.y, Math.hypot(v.x, v.z)) : b.k > .82 ? .75 : -.30; spread = drop && b.k > .45 ? .22 : 1; b.beat += dt * (drop ? 26 : 46); b.lookTo = b.dipTo = 0
        if (b.k >= 1) { if (drop) { ring(o.position.x, o.position.z); hooks.splash?.(o.position); b.fish.visible = Math.random() < .75; const P = at(b.back); fly(b, v.set(...P), .5, 'go') } else { b.state = 'sit'; b.cock = 1; if (b.fish.visible) b.blow = 3.2; b.t = Math.max(b.t, 5) } }
      }
      b.spread = damp(b.spread, spread, spread > b.spread ? 16 : 9, dt); b.pitch = damp(b.pitch, pitch, 9, dt); b.bank = damp(b.bank, bank, 8, dt); b.look = damp(b.look, b.lookTo, 13, dt); b.dip = damp(b.dip, b.dipTo, 11, dt); b.cock = Math.max(0, b.cock - dt * .9)
      o.rotation.set(b.pitch, b.yaw, b.bank); b.b.head.rotation.set(b.dip - b.pitch * (b.state === 'sit' ? 0 : .5), b.look, 0); b.b.tail.rotation.x = -Math.sin(b.cock * 9) * b.cock * .5 + (b.state === 'sit' ? Math.sin(time * 1.3 + i) * .03 : -.12); b.b.body.scale.setScalar(1 + Math.sin(time * 2.1 + i * 2) * .008 + (night ? .06 : 0))
      const flap = Math.sin(b.beat) * .85; b.wings.forEach(({ root, a, h }) => { root.visible = b.spread > .05; const s = b.spread; a.rotation.set(-.05, lerp(-1.35, -.05, s), lerp(-.2, .15 + flap, s)); h.rotation.set(0, lerp(-1.0, -.15, s), Math.sin(b.beat - .9) * .45 * s) })
    })
  } }
}
