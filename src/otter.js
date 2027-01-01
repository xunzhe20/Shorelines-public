import * as THREE from 'three'
import { createPet } from './creatures.js'
import { patch, U, dull } from './shared.js'
import { ring } from './water.js'

const { damp, clamp, smoothstep, lerp } = THREE.MathUtils, rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], angle = a => Math.atan2(Math.sin(a), Math.cos(a))

// A smooth-coated otter, as they live along Singapore's shores. It hunts by diving, brings its fish to the beach and eats it from the head down, holding it in its paws;
// rolls on dry sand to look after its coat; stands up on its back legs when something needs a better look; and leaves by water when it is crowded. It is never touched.
export function createOtter(make, { terrain, blocked, shore: coast, lights = [], hooks = {} }) {
  const body = createPet(make, 'otter'), pos = body.object.position, b = body.bones, S = 1, L = body.size, lv = () => U.uLevel.value, deep = (x, z) => lv() - terrain.heightAt(x, z)
  body.object.rotation.order = 'YXZ'
  const fish = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7).scale(.085, .024, .013), patch(dull({ color: new THREE.Color(.36, .39, .37) }), { key: 'catch' })), fin = new THREE.Mesh(new THREE.ConeGeometry(.026, .04, 4).rotateZ(-Math.PI / 2).scale(1, 1, .3).translate(-.094, 0, 0), fish.material); fish.add(fin); fish.visible = false; fish.position.set(0, -.034, -.128); b.head.add(fish)
  let yaw = 0, rate = 0, speed = 0, tilt = 0, state = 'swim', t = 3, goal = null, plan = null, under = 0, underTo = 0, float = 1, vx = 0, vz = 0, px = 0, pz = 0, wake = 0, bubbles = 0, bank = null, alarm = 0, seen = 0, watched = 0, calm = 0, done = 0, wet = 0, chirpAt = 0, y = 0, asleep = false, spinT = 0, acts = 0, idle = 0, tries = 0, ax = 0, az = 0
  const open = (ax, az, bx, bz, need = .20) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .3); for (let i = 1; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (deep(x, z) < need || blocked(x, z)) return false } return true }
  // Finds a way through the water, round stones and posts: cells of .6 m, spreading out from the goal.
  const G = .6, GX = 1, GZ = -15, NX = 46, NZ = 48, cell = (x, z) => clamp(Math.round((z - GZ) / G), 0, NZ - 1) * NX + clamp(Math.round((x - GX) / G), 0, NX - 1), maps = new Map()
  const wet_ = () => { const k = lv() > .13 ? 1 : 0; if (!maps.has(k)) { const l = k ? .26 : 0, m = new Uint8Array(NX * NZ); for (let i = 0; i < m.length; i++) { const x = GX + i % NX * G, z = GZ + (i / NX | 0) * G; m[i] = l - terrain.heightAt(x, z) > .13 && !blocked(x, z) ? 1 : 0 } let best = null; const seen = new Uint8Array(m.length); for (let s = 0; s < m.length; s++) if (m[s] && !seen[s]) { const q = [s]; seen[s] = 1; for (let i = 0; i < q.length; i++) for (const d of [1, -1, NX, -NX]) { const n = q[i] + d; if (m[n] && !seen[n] && (Math.abs(d) > 1 || (n / NX | 0) === (q[i] / NX | 0))) { seen[n] = 1; q.push(n) } } if (!best || q.length > best.length) best = q }
      // Only the open sea counts, not pools that are cut off from it.
      m.fill(0); for (const c of best || []) m[c] = 1; maps.set(k, m) } return maps.get(k) }
  const kept = new Map(), shore = () => { const c = coast(); if (!kept.has(c)) { const m = wet_(), pool = c.pool.filter(p => m[cell(...p)]); kept.set(c, { pool, banks: c.banks.filter(b => m[cell(b.wx, b.wz)]) }) } return kept.get(c) }
  const route = to => {
    const m = wet_(), a = cell(pos.x, pos.z), b = cell(to[0], to[1]), from = new Int32Array(NX * NZ).fill(-1), q = [b]; from[b] = b
    for (let i = 0; i < q.length && from[a] < 0; i++) { const c = q[i], x = c % NX, z = c / NX | 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + u, Z = z + v, n = Z * NX + X; if (X < 0 || Z < 0 || X >= NX || Z >= NZ || from[n] >= 0 || !m[n] && n !== a) continue; if (u && v && (!m[z * NX + X] || !m[Z * NX + x])) continue; from[n] = c; q.push(n) } }
    if (from[a] < 0) return null; const out = []; for (let c = a; c !== b;) { c = from[c]; out.push([GX + c % NX * G, GZ + (c / NX | 0) * G]) } out.push(to); return out
  }
  const start = pick(shore().pool) || [12, 0]; pos.set(start[0], 0, start[1]); px = pos.x; pz = pos.z; y = lv() - L * 1.44
  let line = []
  const head = to => { line = route(to) || []; return line.length > 0 || Math.hypot(to[0] - pos.x, to[1] - pos.z) < .7 }
  const follow = () => { while (line.length > 1 && (Math.hypot(line[0][0] - pos.x, line[0][1] - pos.z) < .35 || open(pos.x, pos.z, line[1][0], line[1][1], .10))) line.shift(); if (line.length === 1 && Math.hypot(line[0][0] - pos.x, line[0][1] - pos.z) < .45) line = []; return line[0] || null }
  const roam = () => { for (let i = 0; i < 6; i++) { const p = pick(shore().pool), d = Math.hypot(p[0] - pos.x, p[1] - pos.z); if (d > 2 && d < 12 && head(p)) return line[0] } return near_() }
  const clearOf = P => { const l = shore().pool.filter(p => Math.hypot(p[0] - P.x, p[1] - P.z) > 6 && [0, 1, 2, 3, 4, 5, 6, 7].every(k => !blocked(p[0] + Math.cos(k * .785) * 1.2, p[1] + Math.sin(k * .785) * 1.2))); return l.length ? pick(l) : null }
  const near_ = () => { let best = null, bd = 1e9; for (const p of shore().pool) { const d = Math.hypot(p[0] - pos.x, p[1] - pos.z); if (d > .8 && d < bd) { bd = d; best = p } } if (best && !head(best)) line = [best]; return line[0] || best }
  const go = (s, time) => { state = s; t = time }
  const ground = (x, z) => terrain.heightAt(x, z), dry = () => deep(pos.x, pos.z) < .10
  // The beach it will use: not close to anyone, but for someone who sits and watches, near enough to be seen well.
  const landing = (P, night) => { let best = null, bs = 1e9; for (const k of shore().banks) { const d = Math.hypot(k.x - P.x, k.z - P.z), s = (night ? 3 * Math.min(...lights.map(l => Math.abs(Math.hypot(l[0] - k.x, l[1] - k.z) - 1.6))) : 0) + Math.abs(d - (watched > 0 ? 5.5 : 8)) + Math.hypot(k.x - pos.x, k.z - pos.z) * .25 + (d < 3.6 ? 40 : 0) + (hooks.seen && !hooks.seen(k.x, k.z) ? 9 : 0) + rand(0, 1.5); if (s < bs) { bs = s; best = k } } return best }
  const api = {
    body, object: body.object, pos, size: L, get yaw() { return yaw }, get state() { return state }, get hidden() { return under > .5 }, get done() { return done }, get asleep() { return asleep }, legs: body.legs, fish,
    // Someone has settled down to watch.
    watch(v) { watched = v ? Math.max(watched, .01) : 0; if (v) done = 0 }, get settled() { return calm },
    head(out) { return b.head.getWorldPosition(out) }, set(s, x, z) { if (x !== undefined) { pos.x = px = x; pos.z = pz = z; body.legs.jump() } go(s, 9) },
    update(dt, walk, dog, night) {
      const P = walk.pos, d = Math.hypot(P.x - pos.x, P.z - pos.z), low = walk.low || walk.tending, still = walk.speed < .25, dg = Math.hypot(dog.pos.x - pos.x, dog.pos.z - pos.z); t -= dt; chirpAt -= dt; if (watched) watched += dt
      calm = damp(calm, d < 11 && still ? low ? 1 : .6 : 0, .5, dt); const room = lerp(walk.speed > 1.8 ? 5.6 : 4.0, 2.2, calm) * (low ? .85 : 1)
      const land = dry(), wd = deep(pos.x, pos.z), now_ = () => wd; let want = 0, target = goal, pose = 'stand', look = 0, nod = 0, wave = 0; asleep = state === 'sleep'
      // Crowded: a sharp call, and into the water.
      if (land && state !== 'flee' && (d < room || dg < 2.4)) { go('flee', 6); hooks.chirp?.(pos, true); plan = null; let q = null, qd = 1e9; for (const p of shore().pool) { const l = Math.hypot(p[0] - pos.x, p[1] - pos.z) + (Math.hypot(p[0] - P.x, p[1] - P.z) < d ? 6 : 0); if (l < qd) { qd = l; q = p } } goal = q; line = q ? [q] : []; fish.visible = false; alarm = 1; hooks.crowded?.() }
      if (state === 'swim' || state === 'flee') {
        if (state === 'flee') { want = land ? 2.5 : 1.7; if (!land && wd > .20) { go('dive', rand(3.5, 5)); underTo = 1; goal = roam() } }
        else { want = .85; goal = follow() || roam(); if (t < 0 && wd > .26) { const home = night || watched > 5 || Math.random() < .34; if (home && !night && Math.random() < .62 || !home) { go('dive', rand(3, 5.5)); underTo = 1; goal = roam(); ring(pos.x, pos.z); hooks.splash?.(pos, .5) } else { bank = landing(P, night); plan = null; go('ashore', 45); goal = null } } }
      } else if (state === 'dive') {
        want = 1.5; underTo = 1; goal = follow() || roam(); if ((bubbles -= dt) < 0) { bubbles = rand(.35, .8); ring(pos.x + rand(-.1, .1), pos.z + rand(-.1, .1)) }
        if (t < 0) { underTo = 0; hooks.splash?.(pos, .7); ring(pos.x, pos.z); fish.visible = alarm < .3 && (watched > 0 || Math.random() < .7); if (fish.visible || watched > 5) { bank = landing(P, night); plan = null; go('ashore', 45); goal = null } else go('swim', rand(4, 9)) }
      } else if (state === 'ashore') {
        if (!bank) go('swim', 4); else {
          if (!plan) { plan = bank; if (!head([bank.wx, bank.wz])) { bank = plan = null; go('swim', 3) } }
          if (plan) { goal = land && line.length === 0 ? [bank.x, bank.z] : follow() || [bank.x, bank.z]; want = land || now_() < .16 ? .8 : 1.0; if (Math.hypot(bank.x - pos.x, bank.z - pos.z) < .24) { plan = null; goal = null; go(wet > .5 ? 'shake' : 'stand', 1.5) } else if (t < 0) { plan = null; go('swim', 5) } }
        }
      } else if (state === 'shake') { spinT += dt; wet = 0; acts = 0; if (t < 0) { go(fish.visible ? 'eat' : night ? 'curl' : 'stand', fish.visible ? 8.5 : .8) } }
      else if (state === 'eat') { pose = 'eat'; if (t < 0) { fish.visible = false; done = 1; hooks.eaten?.(); go('look', 3) } }
      else if (state === 'look') { pose = 'tall'; const g = angle(Math.atan2(-(P.x - pos.x), -(P.z - pos.z)) - yaw); look = clamp(g, -1, 1); if (chirpAt < 0) { chirpAt = 9; hooks.chirp?.(pos, false) } if (t < 0) go(night ? 'curl' : acts > 3 ? 'stand' : Math.random() < .7 ? 'roll' : 'groom', rand(5, 7)) }
      else if (state === 'roll') { if (t < 0) { done = 2; hooks.rolled?.(); go('stand', 1.2) } }
      else if (state === 'groom') { pose = 'sit'; if (t < 0) go('rest', rand(6, 12)) }
      else if (state === 'rest') { pose = 'lie'; if (t < 0) { if (++acts < 4) go('look', 3); else { goal = null; go('leave', 12) } } }
      else if (state === 'curl') { pose = 'sleep'; if (t < 0) go('sleep', 9999) } else if (state === 'sleep') { pose = 'sleep'; if (!night) go('look', 3.5) }
      else if (state === 'leave') { want = .7; if (!goal && bank) goal = [bank.wx, bank.wz]; if (!land && wd > .24) { goal = roam(); go('swim', rand(5, 9)) } else if (t < 0) go('look', 3) }
      else if (state === 'stand') { if (d < 9 && !seen) { seen = 1; go('look', 3.5) } else if (t < 0) { acts++; if (acts > 3 && !night) { goal = null; line = []; go('leave', 14) } else go(fish.visible ? 'eat' : pick(['roll', 'groom', 'look']), rand(5, 8)) } }
      if (d > 12) seen = 0; alarm = damp(alarm, 0, .12, dt)

      // If it has got nowhere for a while, it gives up on that way: a new route, and after a few of those it slips under and comes up in open water.
      if (want > 0) { idle += dt; if (Math.hypot(pos.x - ax, pos.z - az) > .45) { ax = pos.x; az = pos.z; idle = 0; tries = 0 } else if (idle > 2.2) { idle = 0; tries++; plan = null; bank = null; line = []; goal = null
        if (tries > 1) { const p = clearOf(P); if (p) { pos.x = px = p[0]; pos.z = pz = p[1]; vx = vz = speed = 0; y = lv() - L * 1.7; under = 1; body.legs.jump(); ring(p[0], p[1]) } tries = 0 }
        go('swim', rand(5, 8)); want = 0 } } else idle = 0
      // Steering. In water it leans into long curves; on land it lopes.
      target = goal; let off = 0; if (want && target) { off = angle(Math.atan2(-(target[0] - pos.x), -(target[1] - pos.z)) - yaw); if (Math.abs(off) > 1.3) want *= .45 } else if (!target) want = 0
      rate = damp(rate, want ? clamp(off * 3, -2.4, 2.4) : pose === 'tall' || state === 'groom' ? clamp(look * .8, -1, 1) : 0, 5, dt); yaw += rate * dt; speed = damp(speed, want, 2.4, dt); if (!want && speed < .02) speed = 0
      // It slides round whatever is in the way.
      if (speed) { const way = [0, .5, -.5, 1, -1, 1.5, -1.5, 2.1, -2.1].find(a => !blocked(pos.x - Math.sin(yaw + a) * (speed * dt + .05), pos.z - Math.cos(yaw + a) * (speed * dt + .05))) ?? 0; pos.x -= Math.sin(yaw + way) * speed * dt; pos.z -= Math.cos(yaw + way) * speed * dt }
      vx = damp(vx, (pos.x - px) / Math.max(dt, .001), 10, dt); vz = damp(vz, (pos.z - pz) / Math.max(dt, .001), 10, dt); px = pos.x; pz = pos.z
      const now = deep(pos.x, pos.z), swims = smoothstep(now, .09, .19); float = damp(float, swims, 6, dt); under = damp(under, state === 'dive' && underTo ? 1 : 0, 2.6, dt); if (float > .6) wet = 1
      const top = lv() - L * 1.40 + Math.sin(U.uTime.value * 1.7) * .008, want_y = lerp(ground(pos.x, pos.z), Math.max(ground(pos.x, pos.z) - L * .2, top - under * .42), float), was = y; y = damp(y, want_y, 7, dt); pos.y = y
      const climb = clamp((y - was) / Math.max(dt, .001) / Math.max(speed, .5), -.9, .7), e = L * 1.1, slope = Math.atan((ground(pos.x - Math.sin(yaw) * e, pos.z - Math.cos(yaw) * e) - ground(pos.x + Math.sin(yaw) * e, pos.z + Math.cos(yaw) * e)) / (2 * e)); tilt = damp(tilt, lerp(slope, climb * .9, float), 5, dt)
      if (float > .5 && under < .4 && speed > .3 && (wake -= dt) < 0) { wake = .55; ring(pos.x - Math.sin(yaw) * L * 1.8, pos.z - Math.cos(yaw) * L * 1.8) }

      const roll = state === 'roll' ? smoothstep(t, 0, .7) : 0, shake = state === 'shake' && t > .3 ? 1 : 0, eat = state === 'eat' ? smoothstep(8.5 - t, .2, 1.1) * smoothstep(t, 0, .5) : 0, tall = pose === 'tall' ? 1 : 0; wave = float * clamp(speed * .8, .15, 1)
      body.pose = float > .5 ? under > .4 ? 'dive' : 'float' : roll > .3 ? 'back' : pose; body.float = float; body.wave = wave; body.spin = roll ? Math.PI * roll + Math.sin(U.uTime.value * 5.2) * .42 * roll : shake ? Math.sin(spinT * 34) * .34 : 0
      const F = body.free, set = (a, q) => q.forEach((n, i) => { a[i] = damp(a[i] || 0, n, 6, dt) }); F.fore = damp(F.fore, Math.max(float > .4 ? 1 : 0, roll > .2 ? 1 : 0, tall, eat > .1 ? 1 : 0), 7, dt); F.hind = damp(F.hind, Math.max(float > .4 ? 1 : 0, roll > .2 ? 1 : 0), 7, dt)
      const paw = Math.sin(U.uTime.value * 7) * .10; set(F.foreAt, float > .4 ? [-.85, .30, -.5, 0] : roll > .2 ? [.7 + paw * 3, .9, .3, .15] : eat ? [-.25 + paw, 1.75, .30, -.16] : [-.55, .85, -.2, -.05]); set(F.hindAt, float > .4 ? [-1.0, .1, -.6, 0] : [.55 - paw * 3, -.6, .3, .2])
      body.look = state === 'groom' ? 1.1 + Math.sin(U.uTime.value * 6) * .06 : look; body.nod = state === 'groom' ? -.6 : eat ? -.22 + Math.max(0, Math.sin(U.uTime.value * 8)) * .16 : nod; body.open = eat ? .4 + .4 * Math.sin(U.uTime.value * 8) : fish.visible ? .25 : 0; body.shut = asleep || roll > .5 ? 1 : 0
      // Eaten from the head: the fish gets shorter bite by bite.
      const left = state === 'eat' ? clamp(t / 7, .12, 1) : 1; fish.scale.set(left, lerp(.7, 1, left), lerp(.7, 1, left)); fish.rotation.z = eat ? .5 : 0
      body.object.rotation.y = yaw; body.update(dt, { x: pos.x, z: pos.z, y: pos.y, yaw, rate, speed: float > .5 ? 0 : speed, vx, vz, tilt, ground })
    }
  }
  return api
}
