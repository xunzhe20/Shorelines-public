import * as THREE from 'three'
import { patch, dull, U } from './shared.js'
import { paint, solid } from './company.js'
import { ring } from './water.js'

const V = (...a) => new THREE.Vector3(...a), rand = (a, b) => a + Math.random() * (b - a)

// The bell at the end of the pier. It hangs from the tall post, swings when it is struck, and comes to rest.
export function createBell(post, y, toward) {
  const g = new THREE.Group(), d = V(toward[0] - post[0], 0, toward[1] - post[1]).normalize(), at = V(post[0], y, post[1]).addScaledVector(d, .30), iron = [.05, .05, .048], bronze = [.30, .19, .075], dark = [.13, .10, .055]
  const arm = solid([paint(new THREE.CylinderGeometry(.012, .012, .36, 7).rotateX(Math.PI / 2).translate(0, 0, .18), iron), paint(new THREE.CylinderGeometry(.008, .008, .25, 6).rotateX(.85).translate(0, -.075, .10), iron)]); arm.position.set(post[0], y + .17, post[1]); arm.rotation.y = Math.atan2(d.x, d.z)
  const cup = new THREE.LatheGeometry([[0, .115], [.030, .113], [.048, .095], [.055, .050], [.066, .005], [.088, -.040], [.094, -.052], [.086, -.052], [.058, .0], [.044, .07], [0, .095]].map(p => new THREE.Vector2(...p)).reverse(), 22)
  const hang = new THREE.Group(), bell = solid([paint(cup, dark, bronze), paint(new THREE.TorusGeometry(.017, .005, 6, 12).translate(0, .130, 0), iron), paint(new THREE.CylinderGeometry(.003, .003, .10, 5).translate(0, -.02, 0), iron), paint(new THREE.SphereGeometry(.014, 10, 8).translate(0, -.066, 0), iron), paint(new THREE.CylinderGeometry(.004, .003, .20, 5).translate(0, -.17, 0), [.34, .26, .16])]); bell.position.y = -.145; hang.add(bell); hang.position.copy(at).setY(y + .165); g.add(arm, hang)
  let a = 0, v = 0; const axis = V(d.z, 0, -d.x)
  return { group: g, p: at.clone().setY(y - .02), n: d.clone(), strike() { v += 3.4 }, get still() { return Math.abs(a) + Math.abs(v) < .02 }, update(dt) { if (this.still) { if (a) { a = v = 0; hang.quaternion.identity() } return } v -= (a * 26 + v * .62) * dt; a += v * dt; hang.quaternion.setFromAxisAngle(axis, a) } }
}

// Flat stones by the water, and one in the air. It touches down, rises, touches down again, a little shorter each time.
export function createSkimmers(terrain, spots, { hit, done }) {
  const g = new THREE.Group(), flat = (r, h, c) => paint(new THREE.SphereGeometry(1, 11, 7).scale(r, h, r * .82), c, c.map(v => v * 1.25)), tones = [[.30, .29, .26], [.38, .32, .26], [.22, .23, .235], [.46, .43, .37]]
  for (const [x, z, y] of spots) { const l = []; for (let i = 0; i < 8; i++) { const a = i * 2.4, r = i < 5 ? .055 + i * .022 : .05; l.push(flat(.045 + (i * 7 % 5) * .006, .011 + (i % 3) * .003, tones[i % 4]).rotateY(a).translate(Math.cos(a) * r, (i < 5 ? .008 : .028 + (i - 5) * .017), Math.sin(a) * r)) } const m = solid(l); m.position.set(x, y, z); g.add(m) }
  const stone = solid([flat(.048, .012, tones[0])]); stone.visible = false; g.add(stone); const v = V(); let fly = false, skips = 0, turn = 0, sink = 0
  return { group: g, stone, held: null, get flying() { return fly }, spots: spots.map(([x, z, y]) => V(x, y + .05, z)),
    take(fn) { this.held = fn; stone.visible = true; fly = false }, throw(vel) { this.held = null; v.copy(vel); fly = true; skips = 0; sink = 0 },
    update(dt) {
      if (this.held) { this.held(stone.position, stone.quaternion); return } if (!fly) return; const p = stone.position
      if (sink) { sink += dt; p.y -= .35 * dt; if (sink > .9) { fly = false; stone.visible = false; done(skips) } return }
      v.y -= 8.6 * dt; v.x *= 1 - .10 * dt; v.z *= 1 - .10 * dt; p.addScaledVector(v, dt); turn += dt * 26; stone.rotation.set(0, turn, 0); const lv = U.uLevel.value, land = terrain.heightAt(p.x, p.z), flat_ = Math.hypot(v.x, v.z)
      if (land > lv - .02 && p.y < land + .015) { fly = false; if (skips) done(skips); setTimeout(() => { if (!fly) stone.visible = false }, 6000); return }
      if (p.y < lv + .012 && v.y < 0) { ring(p.x, p.z); if (flat_ > 2.7 && -v.y < flat_ * .62 && skips < 14) { skips++; p.y = lv + .013; const k = rand(.74, .84); v.x *= k; v.z *= k; v.y = Math.min(1.9, Math.max(.75, flat_ * .19)) * rand(.85, 1.1); hit(p, skips) } else { sink = .01; hit(p, 0) } }
    } }
}
