import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { patch, dull, U } from './shared.js'

const rand = (a, b) => a + Math.random() * (b - a), V = (...a) => new THREE.Vector3(...a)
export const paint = (geo, c, d = c) => { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, a = new Float32Array(n * 3); g.computeBoundingBox(); const { min, max } = g.boundingBox; for (let i = 0; i < n; i++) { const k = (p.getY(i) - min.y) / Math.max(1e-4, max.y - min.y); for (let j = 0; j < 3; j++) a[i * 3 + j] = c[j] + (d[j] - c[j]) * k } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g }
let plain = null
export const solid = list => { const m = new THREE.Mesh(mergeGeometries(list), plain ||= patch(dull({ vertexColors: true }), { key: 'smallthings', color: 'diffuseColor.rgb *= mix(.72, 1.16, texture2D(uNoise, vW.xz*2.3+vW.y*3.1).g);' })); m.receiveShadow = true; return m }

// Everything that belongs to sitting by the fire: a fish on a stick, logs to put on, and what happens when someone sits down.
export function createCompany({ fire, seat, pets, surveyor, walk, sound, hand, terrain, hooks }) {
  const group = new THREE.Group(), [fx, fy, fz] = fire, base = V(fx - .27, terrain.heightAt(fx - .27, fz + .52) - .02, fz + .52), tip = V(fx - .11, base.y + .52, fz + .17), way = tip.clone().sub(base), Q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.clone().normalize())
  const stick = solid([paint(new THREE.CylinderGeometry(.006, .009, way.length(), 6).translate(0, way.length() / 2, 0), [.10, .06, .035])]); stick.position.copy(base); stick.quaternion.copy(Q)
  // A small sea bream, brown at the edges.
  const body = new THREE.SphereGeometry(1, 12, 9).scale(.034, .088, .014), tail = new THREE.ConeGeometry(.026, .045, 4).scale(1, 1, .28).rotateX(Math.PI).translate(0, .108, 0), fin = new THREE.ConeGeometry(.012, .05, 4).scale(1, 1, .3).rotateZ(1.3).translate(.036, .012, 0)
  const fish = solid([paint(body, [.30, .17, .075], [.42, .29, .15]), paint(tail, [.13, .07, .035]), paint(fin, [.13, .07, .035])]), onStick = way.clone().setLength(way.length() - .13).add(base); fish.position.copy(onStick); fish.quaternion.copy(Q)
  const logGeo = [paint(new THREE.CylinderGeometry(.034, .040, .30, 9).rotateZ(Math.PI / 2), [.10, .062, .040]), ...[-1, 1].map(s => paint(new THREE.CylinderGeometry(.032, .032, .004, 9).rotateZ(Math.PI / 2).translate(s * .151, 0, 0), [.40, .27, .15]))], log = solid(logGeo); log.visible = false
  const T0 = { value: -99 }, sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 46 * 3 }, () => Math.random()), 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uT0: T0, uPx: { value: 800 } },
    vertexShader: 'uniform float uTime, uT0, uPx; varying float v; void main(){ float a = uTime-uT0-position.y*.7, l = 1.0+position.x*1.5, k = clamp(a/l, 0., 1.); vec3 p = vec3((position.x-.5)*.25+sin(a*4.+position.z*9.)*.10*k+k*.35, (.9+position.z*1.5)*k*(1.5-.5*k), (position.z-.5)*.25+cos(a*3.+position.x*9.)*.12*k); vec4 w = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*w; v = step(0., a)*(1.-k); gl_PointSize = clamp(uPx*.017/max(-w.z, .2), 1., 16.)*step(.001, v); }',
    fragmentShader: 'varying float v; void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(vec3(2.2, .75, .13)*smoothstep(1., .1, r)*v, 1.); }' })); sparks.position.set(fx, fy + .05, fz); sparks.frustumCulled = false; sparks.layers.set(1); sparks.renderOrder = 8; sparks.visible = false
  group.add(stick, fish, log, sparks)
  const S = { fire: [fx, fz], knee: [1.34, 6.86], by: [2.06, 5.93], apart: [2.28, 5.60], warm: [1.95, 6.40], catBy: [2.08, 6.98], robot: [1.72, 5.35] }
  let blaze = 0, sat = false, t = 0, count = 0, last = null, act = null, wait = 0, gone = 0, fly = null, part = null, fresh = false; const vel = V(), at = V(), spin = V()
  const quiet = () => pets.dog.pos.distanceTo(walk.at) < 24
  function choose() {
    const near = (a, r) => Math.hypot(a.pos.x - fx, a.pos.z - fz) < r, all = []
    if (quiet()) { all.push(['lean', 3]); if (!gone) all.push(['share', count < 2 ? 3 : 2.2]); if (near(pets.cat, 22)) all.push(['pair', 2.4]) }
    if (count > 1 && surveyor.state !== 'ask' && !surveyor.asked && near(surveyor, 26)) all.push(['robot', .7])
    const l = all.filter(([k]) => k !== last); if (!l.length) return null; let r = Math.random() * l.reduce((s, q) => s + q[1], 0); for (const [k, w] of l) if ((r -= w) <= 0) return k; return l[0][0]
  }
  const begin = kind => { act = kind; last = kind; t = 0; pets.hearth(kind, S); if (kind === 'robot') { surveyor.join({ at: S.robot, look: [fx, fy, fz] }); pets.company.robot = [S.robot[0], fy + .5, S.robot[1]] } if (kind === 'share') pets.company.fish = onStick.toArray() }
  const over = () => { if (act === 'robot') surveyor.leave(); act = null }
  const put = v => { fish.visible = v; if (v) { fish.position.copy(onStick); fish.quaternion.copy(Q); fish.scale.setScalar(1) } }
  return {
    group, spots: S, get hot() { return blaze > .55 || !!fly || part === 'log' }, get act() { return act }, begin, fish, onStick,
    // Where there is something to see, for the eyes to rest on: whoever is here, and a little of the fire.
    look(out) { const h = pets.company; if (!sat || !act || !h) return null; const d = pets.dog.pos, c = pets.cat.pos; out.set(fx, fy, fz); if (act === 'robot' && surveyor.joined) return out.lerp(at.set(S.robot[0], fy + .5, S.robot[1]), .6); if (act === 'pair' && h.catIn) { at.copy(c).lerp(d, h.dogIn ? .45 : 0); at.y += .16; return out.lerp(at, .85) } if (h.dogIn) { at.copy(d); if (act === 'share' && h.catIn) at.lerp(c, .4); at.y += .34; return out.lerp(at, innerWidth < innerHeight ? act === 'share' && !h.fed ? .34 : .8 : .62) } return null },
    // What can be done from the seat right now.
    get offer() { const h = pets.company; if (!sat || hand.busy || !h) return null; if (act === 'share' && h.dogIn && !h.fed && fish.visible) return { p: onStick, use: 'Share the Fish', action: 'share' }; if (['lean', 'share', 'robot'].includes(act) && h.dogIn && h.dogInT > 1.2 && (act !== 'share' || h.fed > 4)) return { p: pets.dog.pos, up: pets.dog.size * 1.5, use: 'Pet the Dog', action: 'lapdog' }; return null },
    sit() { sat = true; count++; wait = count === 1 ? .5 : rand(.8, 1.8); fresh = true; t = 0 },
    stand() { if (!sat) return; sat = false; over(); pets.hearth(null) },
    // Half for the dog, out of the hand; the other half lands in front of the cat.
    share() {
      const h = pets.company; if (!h || h.fed) return; const head = v => { pets.dog.body.bones.head.getWorldPosition(v); v.y -= .05; return v.lerp(walk.at, .16) }
      hand.do('carry', { from: v => v.copy(onStick), took: () => { part = 'hand'; sound.scoop() }, to: head, wait: .5, then: () => {
        h.fed = .01; h.fish = null; sound.munch(pets.dog.pos.x, pets.dog.pos.z); hooks.shared?.()
        // The rest of it falls beside the cat.
        fish.scale.set(1, .55, 1); part = null; h.scrap = [S.catBy[0] + .02, S.catBy[1] - .22]; fly = { o: fish, to: V(h.scrap[0], terrain.heightAt(...h.scrap) + .02, h.scrap[1]), done: () => { if (h.catIn || !h.noCat) h.catFed = .01; setTimeout(() => sound.munch(...h.scrap), 700) } }; vel.set((h.scrap[0] - fish.position.x) / .55, 1.6, (h.scrap[1] - fish.position.z) / .55); gone = 100
      } })
    },
    // A log from the pile. From the seat or standing, it goes the same way: held out, let go, and up go the sparks.
    feed(then) {
      if (hand.busy || fly) return false; log.visible = true; part = 'log'; const from = walk.at, dx = fx - from.x, dz = fz - from.z, d = Math.hypot(dx, dz), k = Math.max(0, d - .52) / d
      hand.do('carry', { to: v => v.set(from.x + dx * Math.min(k, .95 / d), fy + .42, from.z + dz * Math.min(k, .95 / d)), then: () => { part = null; fly = { o: log, to: V(fx, fy + .02, fz), spin: 5, done: () => { blaze = 1; T0.value = U.uTime.value; sparks.visible = true; sound.log(fx, fz); setTimeout(() => { log.visible = false }, 5200); then?.() } }; vel.set((fx - log.position.x) / .42, 1.3, (fz - log.position.z) / .42) } }); return true
    },
    // After the hand has moved.
    update(dt, px) {
      if (blaze > 0) { blaze = Math.max(0, blaze - dt / 34); const k = blaze > .97 ? (1 - blaze) / .03 : blaze; U.uBlaze.value = 1 + 1.25 * k * k * (3 - 2 * k) } else U.uBlaze.value = 1
      sparks.visible = U.uTime.value - T0.value < 4; sparks.material.uniforms.uPx.value = px
      if (part) { const o = part === 'log' ? log : fish; o.position.copy(hand.palm); o.quaternion.copy(hand.grip); if (part === 'hand') o.quaternion.multiply(turn) }
      if (fly) { const o = fly.o; vel.y -= 7.4 * dt; o.position.addScaledVector(vel, dt); if (fly.spin) o.rotateY(fly.spin * dt); if (o.position.y <= fly.to.y && vel.y < 0) { o.position.copy(fly.to); if (o === fish) o.rotation.set(Math.PI / 2, 0, 1); const f = fly; fly = null; f.done() } }
      if (gone > 0) { gone -= dt; const h = pets.company; if (fish.visible && !fly && !part && (h?.catFed > 6 || gone < 80)) fish.visible = false; if (gone <= 0) { gone = 0; put(true) } }
      if (!sat) return; t += dt; if (act) { const h = pets.company; if (!h || h.over) { over(); wait = 3; t = 0 } else if (t > (act === 'share' ? h.fed ? 1e9 : 60 : act === 'robot' ? 80 : 1e9)) { over(); t = 0; wait = 4 } else if (t > 95) { over(); t = 0; wait = rand(2, 8) } return }
      if (t > wait) { t = 0; if (fresh || Math.random() < .78) { fresh = false; const k = choose(); if (k) begin(k); else wait = 8 } else wait = rand(9, 16) }
    }
  }
}
const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, Math.PI / 2))
