import * as THREE from 'three'
import { createPet } from './creatures.js'
import { findPath } from './path.js'
import { U } from './shared.js'

const rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], angle = a => Math.atan2(Math.sin(a), Math.cos(a)), { damp, clamp } = THREE.MathUtils

// A stray dog, who likes company, and a stray cat, who has to be won over.
export function createPets(make, { places, walk, level = () => 0, spots, perches = [], hooks = {} }) {
  const ways = [walk.open(.14, .10, .8, .24), walk.open(.20, .34, .8, .32)], fits = walk.open(.27, .60, .6, .42)
  const hark = { t: 0, p: null }
  const animal = (kind, start, pace0) => {
    const body = createPet(make[kind], kind), pos = body.object.position, big = kind === 'dog'; pos.set(start[0], places.top(...start).y, start[1])
    let leap = 0, turning = false, jump = null, chk = 2, deaf = 0, deafAt = [0, 0], foot = pos.y, floor = null, queue = [], speed = 0, yaw = rand(-3, 3), rate = 0, goal = null, tilt = 0, stuck = 0, stepAt = 0, vx = 0, vz = 0, px = pos.x, pz = pos.z
    const L = body.size, ground = (x, z, y) => { const s = places.stand(x, z, foot, null); return s && Math.abs(s.y - foot) < .34 ? s.y : foot }
    const go1 = (x, z) => { const s = places.stand(x, z, foot, floor, .8); if (!s) return false; pos.x = x; pos.z = z; foot = s.y; floor = s.name; return true }
    const a = { ...body, body, kind, pos, state: 'rest', t: rand(2, 5), pace: pace0, get speed() { return speed }, get busy() { return queue.length > 0 || !!jump }, perch: null, get jumping() { return !!jump }, get route() { return queue.map(q => [+q.x.toFixed(2), +q.z.toFixed(2)]) }, get yaw() { return yaw },
      // First the comfortable way, dry and with room on both sides. Then a tighter one, through shallow water if need be.
      go(x, z, pace = pace0) {
        a.pace = pace; if (jump) { jump.then = [x, z, pace]; return true } stuck = 0
        if (a.perch) { a.down([x, z, pace]); return true }
        if (deaf > 0 && Math.hypot(x - deafAt[0], z - deafAt[1]) < .6) return false; queue = []
        const plan = (from, w) => { const l = findPath(from, { x, z }, w, 1500, 1.35), e = l[l.length - 1]; l.left = e ? Math.hypot(e.x - x, e.z - z) : 99; return l }, from = { x: pos.x, z: pos.z, y: foot, on: floor }
        for (const w of ways) { const l = plan(from, w); if (l.left < .7) { queue = l; return true } if (l.length && (!queue.length || l.left < queue.left - .8)) queue = l }
        // No way on foot from here: on top of a stone, or wedged beside one. It jumps to ground from which there is a way.
        let best = queue.length ? Math.min(queue.left, Math.hypot(pos.x - x, pos.z - z)) : 99; const out = walk.free(pos, ways[0], o => { const l = plan({ x: o.x, z: o.z, y: o.y, on: o.name }, ways[0]); return l.left < .7 || l.left < best - 1.2 }, 3.4, floor === 'Ruin') || (floor === 'Ruin' && best > Math.hypot(pos.x - x, pos.z - z) - .5 ? walk.free(pos, ways[1], o => Math.hypot(o.x - x, o.z - z) < Math.hypot(pos.x - x, pos.z - z) - .3, 4, true) || walk.free(pos, ways[1], undefined, 4, true) : null); if (out) { queue = []; a.hop(out.x, out.z, [x, z, pace]); return true }
        if (queue.length && queue.left < Math.hypot(pos.x - x, pos.z - z) - .5) return true; queue = []; deaf = 3; deafAt = [x, z]; return false
      },
      // Off the stone again, on the side it came up; or, with the sea in, wherever is dry.
      down(then = null) { const [x, z] = a.perch.foot, g = places.top(x, z), o = ways[0](x, z, g.y, g.name) ? { x, z } : walk.free(pos, ways[0], undefined, 4) || walk.free(pos, ways[1], undefined, 4) || { x, z }; a.perch = null; a.hop(o.x, o.z, then) },
      // A jump, up or down: it looks, gathers itself, and goes. `then` is where it was on its way to.
      hop(x, z, then = null, done = null) { const s = places.top(x, z), d = Math.hypot(x - pos.x, z - pos.z), up = s.y - foot; queue = []; goal = Math.atan2(-(x - pos.x), -(z - pos.z)); jump = { x0: 0, z0: 0, y0: 0, x, z, y: s.y, name: s.name, t: -.55, T: .30 + d * .13 + Math.abs(up) * .10, h: .12 + Math.abs(up) * .32 + d * .05, then, done } },
      halt() { queue = [] }, get leaping() { return leap > 0 }, leap() { leap = .42 },
      put(x, z) { const s = places.top(x, z); queue = []; jump = a.perch = null; speed = 0; pos.set(x, s.y, z); px = x; pz = z; foot = s.y; floor = s.name; body.legs.jump() },
      // Turns on the spot to look at a point, or to stand a little sideways to it.
      face(x, z, aside = 0) { goal = Math.atan2(-(x - pos.x), -(z - pos.z)) + aside },
      watch(x, y, z, on = 1) { const g = angle(Math.atan2(-(x - pos.x), -(z - pos.z)) - yaw), d = Math.hypot(x - pos.x, z - pos.z), k = clamp((2.5 - Math.abs(g)) / .7, 0, 1); body.look = clamp(g, -1.2, 1.2) * on * k; body.nod = on * k * clamp(Math.atan2(y - pos.y - L * 1.75, d), -.6, .65) },
      move(dt) {
        if (hark.t > 0 && !queue.length && !a.near) { a.watch(hark.p.x, hark.p.y, hark.p.z, 1); body.nod = .12 }
        deaf -= dt
        // Whoever has come to rest where there is no room to stand, with a paw in a stone or half over an edge, moves to where there is.
        if (!queue.length && !jump && !a.perch && !a.near && (chk -= dt) < 0) { chk = 2.5; if (!fits(pos.x, pos.z, foot, floor)) { const o = walk.free(pos, ways[0]); if (o) a.hop(o.x, o.z) } }
        if (a.perch && !jump && level() > foot - .06) a.down()
        if (jump) {
          const j = jump, was = j.t; j.t += dt
          if (j.t < 0) { goal = Math.atan2(-(j.x - pos.x), -(j.z - pos.z)); body.pose = j.t > -.32 ? 'creep' : 'stand'; body.look = 0; body.nod = j.y < foot ? -.2 : .3 }
          else {
            if (was < 0) { j.x0 = pos.x; j.z0 = pos.z; j.y0 = pos.y; j.len = Math.hypot(j.x - pos.x, j.z - pos.z) || .01; if (Math.abs(angle(goal - yaw)) > .5) { j.t = -.02; j.late = (j.late || 0) + dt; if (j.late < 1.2) return a.settle(dt) } hooks.hop?.(a) }
            const k = Math.min(1, j.t / j.T), y = THREE.MathUtils.lerp(j.y0, j.y, k) + 4 * k * (1 - k) * j.h, rise = (y - pos.y) / Math.max(dt, .001), run = j.len / j.T
            pos.x = THREE.MathUtils.lerp(j.x0, j.x, k); pos.z = THREE.MathUtils.lerp(j.z0, j.z, k); foot = pos.y = y; body.pose = 'stand'; yaw += angle(goal - yaw) * (1 - Math.exp(-9 * dt)); tilt = damp(tilt, clamp(Math.atan2(rise, run) * .7, -.75, .75), 11, dt); px = pos.x; pz = pos.z; vx = vz = 0; speed = 0; body.object.rotation.y = yaw
            body.legs.jump(); if (k >= 1) { foot = pos.y = j.y; floor = j.name; jump = null; tilt *= .4; body.legs.jump(); chk = 3; hooks.paw?.(a); j.done?.(); if (j.then) a.go(...j.then) }
            body.update(dt, { x: pos.x, z: pos.z, y: pos.y, yaw, rate: 0, speed: 0, vx: 0, vz: 0, tilt, ground: () => foot }); if (jump) body.legs.jump(); return
          }
        }
        a.settle(dt)
      },
      settle(dt) {
        let want = 0, off = 0, tx = 0, tz = 0
        while (queue.length > 1 && Math.hypot(queue[0].x - pos.x, queue[0].z - pos.z) < .10 + speed * .16) queue.shift()
        if (queue.length === 1 && Math.hypot(queue[0].x - pos.x, queue[0].z - pos.z) < .06 + speed * .05) queue.shift()
        if (queue.length) {
          let left = 0, q = pos; for (const n of queue) { left += Math.hypot(n.x - q.x, n.z - q.z); q = n } const g = queue[0], dx = g.x - pos.x, dz = g.z - pos.z, d = Math.hypot(dx, dz) || 1; tx = dx / d; tz = dz / d
          goal = Math.atan2(-dx, -dz); off = angle(goal - yaw)
          // It goes where it is facing. A sharp corner is turned almost on the spot, and it slows down in time to stop.
          want = Math.min(a.pace, Math.sqrt(2 * L * 6 * left) * .8 + .05) * (Math.abs(off) > 1.1 ? .10 : Math.max(.3, Math.cos(off)))
        }
        // Sitting or lying down, it turns its head. Only for something well to the side does it get up and turn round.
        if (!queue.length && goal !== null && ['sit', 'lie', 'nap'].includes(body.pose)) { if (!turning) { if (Math.abs(angle(goal - yaw)) < (body.pose === 'sit' ? .5 : .8)) goal = null; else turning = true } } else turning = false
        body.up = turning && goal !== null
        const turnMax = queue.length ? 2.4 + speed * 1.1 : 2.1, wish = goal === null ? 0 : clamp(angle(goal - yaw) * (queue.length ? 5 : 3.4), -turnMax, turnMax); rate = damp(rate, wish, 9, dt); yaw += rate * dt; if (!queue.length && goal !== null && Math.abs(angle(goal - yaw)) < .03) { goal = null; turning = false }
        speed = damp(speed, want, want > speed ? 3.6 : 6, dt); if (!want && speed < .02) speed = 0
        if (speed > .01) {
          const st = speed * dt, hx = -Math.sin(yaw), hz = -Math.cos(yaw), k = queue.length ? clamp(.25 + Math.abs(off) * .5, 0, .8) : 0, mx = hx * (1 - k) + tx * k, mz = hz * (1 - k) + tz * k, m = Math.hypot(mx, mz) || 1, x = pos.x + mx / m * st, z = pos.z + mz / m * st
          const free = Math.hypot(x - walk.at.x, z - walk.at.z) > L * 1.5 || Math.hypot(x - walk.at.x, z - walk.at.z) > Math.hypot(pos.x - walk.at.x, pos.z - walk.at.z)
          if (free && (go1(x, z) || queue.length && go1(pos.x + tx * st, pos.z + tz * st))) stuck = Math.max(0, stuck - dt); else if (queue.length && (stuck += dt) > .7) { stuck = 0; const g = queue[queue.length - 1], o = walk.free(pos, ways[0]); queue = []; if (o) a.hop(o.x, o.z, [g.x, g.z, a.pace]) }
        }
        // Gives way to someone walking through it, one step at a time.
        const ax = pos.x - walk.at.x, az = pos.z - walk.at.z, ad = Math.hypot(ax, az), room = L * (big ? 1.55 : 1.9); if (ad < room && ad > .01 && !a.near) { const st = Math.min(.9, (room - ad) * 5) * dt; go1(pos.x + ax / ad * st, pos.z + az / ad * st) }
        vx = damp(vx, (pos.x - px) / Math.max(dt, .001), 12, dt); vz = damp(vz, (pos.z - pz) / Math.max(dt, .001), 12, dt); px = pos.x; pz = pos.z
        pos.y = damp(pos.y, foot, 11, dt); if (leap > 0) { leap -= dt; pos.y += Math.sin(clamp(leap / .42, 0, 1) * Math.PI) * L * 5.2 * dt * 1.6 } body.object.rotation.y = yaw; const e = L * .72, sx = Math.sin(yaw) * e, sz = Math.cos(yaw) * e; tilt = damp(tilt, Math.atan((ground(pos.x - sx, pos.z - sz) - ground(pos.x + sx, pos.z + sz)) / (2 * e)), 6, dt)
        body.update(dt, { x: pos.x, z: pos.z, y: pos.y, yaw, rate, speed, vx, vz, tilt, ground })
        if (speed > .3 && (stepAt += speed * dt) > L) { stepAt = 0; hooks.paw?.(a) }
      } }
    return a
  }

  const dog = animal('dog', spots.dog[0], 1.0), cat = animal('cat', spots.cat[0], .55), held = { dog: false, cat: false }, hello = { dog: 0, cat: 0 }
  let hearth = null, chase = null, greet = 6, follow = 0, game = null, guide = null, bowl = 0, trust = .12, spooked = 0, offer = 0, offerT = 0, sniffed = 0, after = 0
  // Where an animal stands to be stroked: a little sideways, its back towards the visitor's right hand.
  const ASIDE = { dog: -1.18, cat: -1.22 }

  function runDog(dt) {
    const P = walk.at, d = Math.hypot(P.x - dog.pos.x, P.z - dog.pos.z), b = dog.body; dog.t -= dt; greet -= dt; hello.dog = Math.max(0, hello.dog - dt); dog.near = held.dog || dog.called > 0 || !!hearth
    let wag = d < 4 ? .5 : 0; b.open = follow > 0 || d < 2.4 ? .55 : 0; b.bliss = b.lean = 0; if (!held.dog) b.press = 0
    b.shut = 0; if (hearth && !game) { wag = byFire(dt, d) }
    else if (held.dog) { b.bliss = 1; b.open = .7; b.pose = 'sit'; b.lean = -.10 + Math.sin(U.uTime.value * .9) * .07; b.look = .42; b.nod = .08; wag = 1; dog.halt(); dog.face(P.x, P.z, ASIDE.dog); dog.state = 'rest'; dog.t = 3 }
    else if (dog.called > 0) { dog.called -= dt; wag = 1; if (dog.busy) { b.pose = 'stand'; b.look = 0; b.nod = .05 } else { b.pose = 'sit'; dog.face(P.x, P.z, ASIDE.dog); dog.watch(P.x, P.y + 1.1, P.z) } }
    else if (game) { play(dt, d); wag = 1 }
    else if (guide) { lead(dt, d); wag = 1 }
    else if (hello.dog > 0) { dog.halt(); b.pose = 'sit'; wag = 1; dog.face(P.x, P.z); dog.watch(P.x, P.y + 1.1, P.z); dog.state = 'rest'; dog.t = 3 }
    else if (follow > 0) {
      follow -= dt; wag = .8; if (!dog.busy) b.pose = 'sit'; dog.watch(P.x, P.y + 1.1, P.z)
      if (d > 2.3 && (!dog.busy || dog.t < 0)) { const k = 1.35 / d; dog.go(P.x + (dog.pos.x - P.x) * k, P.z + (dog.pos.z - P.z) * k, d > 5 ? 3.1 : d > 3 ? 1.8 : 1.2); dog.t = .9 } else if (d < 1.35 && dog.busy) dog.halt(); else if (!dog.busy) dog.face(P.x, P.z)
      if (follow <= 0) { greet = rand(35, 70); dog.state = 'rest'; dog.t = 1 }
    } else if (d < 8.5 && greet < 0) { follow = rand(16, 30); dog.t = 0; hooks.notice?.(dog) }
    else if (climb(dog)) { b.look = b.nod = 0 }
    else if (dog.state === 'walk') { b.look = Math.sin(dog.t * .5) * .25; b.nod = 0; if (!dog.busy) { dog.state = 'rest'; dog.t = rand(6, 18); b.pose = pick(['sniff', 'sit', 'lie', 'sniff', 'stand']) } }
    else {
      if (d < 3.5) dog.watch(P.x, P.y + 1.1, P.z); else { b.look = Math.sin(dog.t * .5) * .5; b.nod = 0 }
      if (dog.t < 0 && wish(dog)) dog.state = 'climb'
      else if (dog.t < 0) { const s = pick(spots.dog); if (dog.go(s[0] + rand(-.8, .8), s[1] + rand(-.8, .8), pick([.95, 1.05, 1.9]))) dog.state = 'walk'; else dog.t = 2 }
    }
    b.wag = damp(b.wag, wag, 4, dt); dog.move(dt)
  }

  // Someone has sat down by the fire. `hearth.kind` says what will happen: the dog leans against them, a fish is shared, or the cat already has the warm place and the dog lies down too close to it.
  const come = (a, key, [x, z], pace, dt) => {
    const h = hearth, k = key + 'Lost'; if (h[key]) return true; const l = Math.hypot(x - a.pos.x, z - a.pos.z); if (l < .22 || h[k] > 5 && l < .8) { h[key] = true; h[key + 'T'] = 0; a.halt(); return true }
    a.body.pose = 'stand'; a.body.look = a.body.nod = 0; if (!a.busy && (h[k + 'W'] = (h[k + 'W'] || 0) - dt) <= 0) { h[k + 'W'] = .5; if (!a.go(x, z, l > 7 ? pace * 1.5 : pace)) h[k] = (h[k] || 0) + 1; if (h[k] > 14) h.over = true } return false
  }
  function byFire(dt, d) {
    const h = hearth, P = walk.at, b = dog.body, S = h.spots; h.t += dt; dog.state = 'rest'; dog.t = 8; b.lean = 0; b.open = d < 3 ? .5 : .2; if (!held.dog) b.press = 0
    if (h.kind === 'robot') { const at = S.knee; if (!come(dog, 'dogIn', at, 1.9, dt)) return .6; h.dogInT += dt; b.pose = h.dogInT > 5 ? 'lie' : 'sit'; dog.face(...S.fire); if (h.robot) dog.watch(...h.robot); return .3 }
    if (h.kind === 'pair' && !h.catIn && h.t < 14 && !h.noCat) { if (d > 3) { come(dog, 'near', [S.by[0] * 2 - S.fire[0], S.by[1] * 2 - S.fire[1]], 1.5, dt) } else { dog.halt(); b.pose = 'sit' } dog.watch(P.x, P.y + 1, P.z); return .5 }
    if (!come(dog, 'dogIn', h.kind === 'pair' ? S.by : S.knee, 2.0, dt)) return .8; const u = h.dogInT += dt; if (!h.first) { h.first = true; hooks.settled?.(h.kind) }
    if (h.kind === 'pair' && !h.noCat) {
      dog.face(...S.fire); const v = h.tapT || 0; b.ears = v > 0 && v < 2.6 ? 1 : 0
      if (v > 0 && v < 2.6) { b.pose = 'lie'; const c = cat.pos; dog.watch(c.x, c.y + .1, c.z); b.look *= v < 1.4 ? .7 : -.35; b.nod = v < 1.4 ? .22 : .1; b.open = 0; return 0 } // told off: ears down, it looks away
      // And it moves over, so that each has its own place.
      if (v && !come(dog, 'over_', S.apart, .8, dt)) return .1
      if (u < 1.6) { b.pose = 'sit'; return .6 } b.pose = v > 9 ? 'nap' : 'lie'; b.shut = v > 11 ? 1 : 0; b.open = v ? 0 : .5; b.look = b.nod = 0; return v ? 0 : .4
    }
    if (h.kind === 'share' && !h.fed) { b.pose = 'sit'; dog.face(P.x, P.z); if (h.fish) dog.watch(...h.fish); else dog.watch(P.x, P.y + .8, P.z); b.open = .9; return 1 }
    if (h.kind === 'share' && h.fed < 4.2) { h.fed += dt; b.pose = h.fed > .6 ? 'eat' : 'sit'; b.look = b.nod = 0; b.open = .5 + .5 * Math.sin(h.fed * 14); return .9 }
    // Closer and closer: it sits, leans, lies down against the visitor's leg, and sleeps.
    if (h.kind === 'share') h.fed += dt; const w = h.kind === 'share' ? h.fed - 4.2 + 4 : u; if (held.dog) { b.bliss = 1; h.rest = 0; b.pose = w > 9 ? 'lie' : 'sit'; b.lean = b.pose === 'sit' ? -.16 + Math.sin(U.uTime.value * .9) * .05 : 0; b.look = .3; b.nod = .05; return .8 }
    if (w < 5) { b.pose = 'sit'; dog.face(P.x, P.z, ASIDE.dog * .8); dog.watch(P.x, P.y + 1, P.z); b.lean = w > 2.5 ? -.18 : 0; return .7 }
    if (w < 9) { b.pose = 'sit'; b.lean = -.22; dog.watch(S.fire[0], P.y + .3, S.fire[1]); b.open = .2; return .3 }
    b.pose = w > 14 ? 'nap' : 'lie'; b.look = b.nod = 0; b.open = 0; b.shut = w > 16 ? 1 : 0; return w > 14 ? 0 : .15
  }
  function catByFire(dt) {
    const h = hearth, b = cat.body, S = h.spots, P = walk.at; cat.state = 'rest'; cat.t = 14; b.bliss = b.lean = b.ears = b.tailUp = 0; b.wag = damp(b.wag, 0, 3, dt); trust = clamp(trust + dt * .006, 0, 1)
    if (h.kind === 'share' && h.t < 3.5) { cat.watch(S.fire[0], cat.pos.y + .3, S.fire[1]); return }
    if (!come(cat, 'catIn', h.kind === 'pair' ? S.warm : S.catBy, 1.0, dt)) { if (h.catInLost > 8) h.noCat = true; b.tailUp = .6; return } const u = h.catInT += dt
    if (h.kind === 'share') {
      if (!h.catFed) { b.pose = 'sit'; cat.face(P.x, P.z); if (h.fish) cat.watch(...h.fish); b.tailUp = .3; return }
      h.catFed += dt; if (h.catFed < 7) { if (h.scrap) cat.face(h.scrap[0], h.scrap[1]); b.pose = 'eat'; b.look = b.nod = 0; return } b.pose = h.catFed > 16 ? 'lie' : 'sit'; cat.face(...S.fire); b.look = b.nod = 0; b.shut = h.catFed > 20 ? .7 : 0; return
    }
    cat.face(...S.fire); const v = h.tapT || 0
    if (h.dogIn && h.dogInT > 3.4) h.tapT = v + dt
    if (!h.dogIn || h.dogInT < 1.4) { b.pose = u > 1.5 ? 'lie' : 'sit'; b.look = b.nod = 0; b.shut = u > 4 && !h.dogIn ? .8 : 0; return }
    // Too close. A long look, two taps, and that is settled.
    if (v < 2.4) { b.pose = 'sit'; const m = dog.body.bones.head.getWorldPosition(nose); cat.watch(m.x, m.y, m.z); b.ears = .7; const k = v > .7 && v < 1.0 || v > 1.15 && v < 1.45; b.tap = k ? 1 : v > .5 && v < 1.6 ? .35 : 0; if (k && !h.hit) { h.hit = true; hooks.tap?.(cat) } else if (!k) h.hit = false; return }
    b.pose = v > 7 ? 'nap' : 'lie'; b.look = b.nod = 0; b.shut = v > 8 ? 1 : 0
  }
  const nose = new THREE.Vector3()
  // The cat and a moving light: a low creep, a jump at it, and nothing there.
  function chasing(dt, d) {
    const c = chase, b = cat.body, p = c.light(c.at); c.t += dt; cat.state = 'rest'; cat.t = 5; b.bliss = b.lean = 0; b.tailUp = 0
    if (!p || c.t > 34 || walk.speed > 2.9 && d < 2.6) { chase = null; cat.halt(); b.pose = 'sit'; after = 0; cat.t = 7; return }
    const l = Math.hypot(p[0] - cat.pos.x, p[1] - cat.pos.z); cat.watch(p[0], cat.pos.y, p[1])
    if (!c.in) { b.pose = 'stand'; b.look = b.nod = 0; if (l < 1.5) { c.in = true; c.w = 1; cat.halt() } else if (!cat.busy) { if (!cat.go(p[0] + (cat.pos.x - p[0]) / l * 1.1, p[1] + (cat.pos.z - p[1]) / l * 1.1, 2.6) && (c.lost = (c.lost || 0) + 1) > 6) chase = null } return }
    if (!p[2]) { b.pose = 'creep'; if (l > 1.9) c.in = false; else if (!cat.busy) cat.face(p[0], p[1]); return } // not yet: it only waits
    b.wag = 1; c.w -= dt; if (c.w > 0) { b.pose = 'creep'; if (!cat.busy) cat.face(p[0], p[1]) } else { b.pose = 'creep'; if (cat.go(p[0], p[1], 2.6)) { cat.leap(); c.jumps = (c.jumps || 0) + 1; hooks.pounce?.(cat, c.jumps) } c.w = rand(1.0, 1.9) }
  }

  // At the very start it knows a good place, and shows the way: ahead a few steps, a look back, on again once someone comes along.
  // Whoever has other plans is not bothered: after a while it lets it be.
  function lead(dt, d) {
    const g = guide, P = walk.at, b = dog.body, left = Math.hypot(g.x - dog.pos.x, g.z - dog.pos.z), mine = Math.hypot(g.x - P.x, g.z - P.z); g.t += dt; g.w += dt; b.pose = 'stand'; b.open = .6
    const end = () => { guide = null; follow = 5; greet = 45; dog.t = 1 }
    if (g.stage === 'go') {
      b.look = b.nod = 0; if (left < .45) { g.stage = 'there'; g.w = 0; dog.halt(); return }
      // Never far ahead of whoever follows, and not behind them either.
      if (d > 4.4 && left < mine) { g.stage = 'wait'; g.w = 0; g.said = false; dog.halt(); return }
      if (!dog.busy && !dog.go(g.x, g.z, 1.9)) { if ((g.lost = (g.lost || 0) + 1) > 20) end(); return } dog.pace = left > mine + .5 ? 3.0 : d < 2 ? 2.3 : 1.8
    } else if (g.stage === 'wait') {
      if (g.w > 2.5 || g.set) b.pose = 'sit'; dog.face(P.x, P.z); dog.watch(P.x, P.y + 1.1, P.z)
      if (!g.said && g.w > .7) { g.said = true; hooks.woof?.(dog); if (!g.set && !g.told) { g.told = true; hooks.lead?.() } }
      if (g.set) { if (g.w > g.set) { g.set = 0; g.stage = 'go'; g.w = 0 } } else if (d < 3.0 || d < 4.2 && g.w > 1 && walk.speed > .4) { g.stage = 'go'; g.w = 0 } else if (g.w > 28 || d > 15) end()
    } else {
      // Here it is. It looks from the visitor to the tablet and back.
      const at = Math.floor(g.w / 1.6) % 2; b.pose = 'sit'; if (at) dog.watch(...g.look); else dog.watch(P.x, P.y + 1.1, P.z); dog.face((P.x + g.look[0]) / 2, (P.z + g.look[2]) / 2); if (d < 2.6) g.near = (g.near || 0) + dt; if (g.near > 9 || g.w > 40 || d > 15) end()
    }
  }

  // Fetch: after the ball, back with it, and down at the thrower's feet.
  function play(dt, d) {
    const g = game, p = g.ball.mesh.position, P = walk.at, b = dog.body, r = Math.hypot(p.x - dog.pos.x, p.z - dog.pos.z); g.t += dt; b.pose = 'stand'
    if (g.stage === 'wait') { b.pose = !dog.busy && d < 2.4 ? 'sit' : 'stand'; b.open = 1; if (!dog.busy) dog.face(P.x, P.z); dog.watch(p.x, p.y, p.z); if (d > 2.6 && !dog.busy && g.t > .8) { g.t = 0; dog.go(P.x + (dog.pos.x - P.x) / d * 1.5, P.z + (dog.pos.z - P.z) / d * 1.5, 2.1) } return }
    if (g.stage === 'chase') {
      dog.watch(p.x, p.y, p.z); if (r < dog.size * 1.9) b.nod = -.55
      if (r < dog.size * 1.45 && p.y - dog.pos.y < dog.size * 1.3) { g.stage = 'carry'; g.t = 0; dog.halt(); hooks.ball?.(); g.ball.held = (v, q) => { b.object.updateMatrixWorld(true); const j = b.bones.jaw || b.bones.head; j.localToWorld(b.bones.jaw ? v.set(0, -.022, -.150) : v.set(0, -.04, -.195)); j.getWorldQuaternion(q) }; return }
      if (g.t > .35 && (!dog.busy || g.t > .8)) { g.t = 0; if (!dog.go(p.x, p.z, 3.4)) { g.lost = (g.lost || 0) + 1; dog.halt(); dog.face(p.x, p.z); if (g.lost === 2) hooks.woof?.(dog); if (g.lost > 14) { game = null; follow = 4 } } else g.lost = 0 }
    } else {
      b.open = .35; b.look = b.nod = 0
      if (d < 1.3 || g.t > 26 || d < 2.8 && g.tried > 2) { g.ball.drop(); p.x += (P.x - dog.pos.x) / Math.max(d, .1) * .12; p.z += (P.z - dog.pos.z) / Math.max(d, .1) * .12; game = null; follow = 14; greet = 30; hello.dog = 2.5; hooks.woof?.(dog); hooks.back?.() }
      else if (!dog.busy || (g.w = (g.w || 0) + dt) > .9) { if (!dog.busy) g.tried = (g.tried || 0) + 1; g.w = 0; dog.go(P.x + (dog.pos.x - P.x) / d * 1.0, P.z + (dog.pos.z - P.z) / d * 1.0, 2.5) }
    }
  }

  // Stones they like to sit on. Now and then one of them goes to the foot of one, jumps up, stays a while and jumps down again.
  const wish = a => { if (a.perch || Math.random() > (a === cat ? .45 : .30)) return false; const other = a === cat ? dog : cat, l = perches.filter(p => p.who.includes(a === cat ? 'c' : 'd') && other.perch !== p && other.aim !== p && Math.hypot(p.foot[0] - a.pos.x, p.foot[1] - a.pos.z) < 16 && Math.hypot(p.at[0] - walk.at.x, p.at[1] - walk.at.z) > 1.4); if (!l.length) return false; const p = pick(l), g = places.top(...p.foot); if (g.y < level() + .02 || !a.go(...p.foot, a.pace > 1.5 ? 1.5 : undefined)) return false; a.aim = p; return true }
  const climb = a => {
    if (a.state !== 'climb') return false; const p = a.aim, b = a.body; if (a.jumping) return true; b.pose = 'stand'; if (a.busy) return true
    if (a.perch) { a.state = 'rest'; a.t = rand(18, 40); b.pose = pick(['sit', 'sit', 'lie']); a.aim = null; return false }
    if (p && Math.hypot(p.foot[0] - a.pos.x, p.foot[1] - a.pos.z) < .4) { a.hop(...p.at, null, () => { a.perch = p }); return true }
    a.state = 'rest'; a.t = rand(4, 8); a.aim = null; return false
  }
  // Somewhere the cat likes that takes it away from the visitor.
  const away = (pace, least = 2.2) => { const P = walk.at, l = spots.cat.map(s => { const from = Math.hypot(s[0] - P.x, s[1] - P.z), run = Math.hypot(s[0] - cat.pos.x, s[1] - cat.pos.z); return [s, from - run * .35 + rand(0, 2), run] }).filter(e => e[2] > least).sort((a, b) => b[1] - a[1]); for (const [s] of l.slice(0, 3)) if (cat.go(s[0] + rand(-.2, .2), s[1] + rand(-.2, .2), pace)) return true; return false }
  function runCat(dt) {
    const P = walk.at, d = Math.hypot(P.x - cat.pos.x, P.z - cat.pos.z), b = cat.body, calm = walk.speed < .2, low = walk.low || walk.tending, room = (2.3 - trust * 1.6) * (cat.perch ? .5 : 1)
    cat.t -= dt; spooked -= dt; bowl = Math.max(0, bowl - dt); hello.cat = Math.max(0, hello.cat - dt); after -= dt; b.bliss = b.lean = 0; b.ears = 0; b.tailUp = 0; b.wag = damp(b.wag, 0, 3, dt); if (!held.cat) b.press = 0; cat.near = held.cat || offer > 0 || !!hearth; b.shut = b.tap = 0
    if (hearth && ['share', 'pair'].includes(hearth.kind) && !hearth.noCat) { catByFire(dt); cat.move(dt); return }
    if (chase && !held.cat && offer <= 0 && bowl <= 0) { chasing(dt, d); cat.move(dt); return }
    // Sitting still near it, or low to the ground, is how it gets used to someone.
    if (d < 6) trust = clamp(trust + dt * (walk.speed > 2.9 ? -.12 : calm ? low ? .035 : .012 : 0), 0, 1)
    if (held.cat) { b.bliss = 1; b.pose = 'sit'; b.lean = -.14 + Math.sin(U.uTime.value * 1.1) * .12; b.look = .40; b.nod = -.05; cat.halt(); cat.face(P.x, P.z, ASIDE.cat); cat.state = 'rest'; trust = clamp(trust + dt * .05, 0, 1) }
    else if (offer > 0) {
      // A hand is held out. It comes low and slowly, stops once, comes on, and smells the fingers.
      offer -= dt; offerT += dt; const [hx, hy, hz] = cat.hand || [P.x, P.y + .4, P.z], r = Math.hypot(hx - cat.pos.x, hz - cat.pos.z), reach = cat.size * 1.42, sure = trust > .6
      if (r > reach) {
        const pause = !sure && offerT > 1.5 && offerT < 2.5; b.pose = sure ? 'stand' : pause ? 'wary' : 'creep'; b.tailUp = sure ? .8 : 0; b.ears = sure ? 0 : .22; cat.watch(hx, hy, hz); if (pause) cat.halt(); else if (!cat.busy) { const k = (r - reach + .09) / r; if (!cat.go(cat.pos.x + (hx - cat.pos.x) * k, cat.pos.z + (hz - cat.pos.z) * k, sure ? .85 : .42)) offer = Math.min(offer, .4) } cat.pace = sure ? .85 : .42
      } else { cat.halt(); cat.face(hx, hz); b.pose = 'wary'; cat.watch(hx, hy, hz); b.nod += Math.sin(U.uTime.value * 11) * .05; sniffed += dt }
    }
    else if (bowl > 0 && spots.bowl) {
      const e = Math.hypot(spots.bowl[0] - cat.pos.x, spots.bowl[1] - cat.pos.z)
      if (e > cat.size * 2.1) { if (!cat.busy) { cat.go(spots.bowl[0] + .02, spots.bowl[1] + .30, 1.25); if (!cat.busy) bowl = 0 } b.pose = 'stand'; b.look = b.nod = 0; b.tailUp = .6 } else { cat.halt(); cat.face(...spots.bowl); b.pose = 'eat'; b.look = b.nod = 0; cat.t = 6; hooks.ate?.(); trust = clamp(trust + dt * .03, 0, 1) }
      cat.state = 'rest'
    }
    else if (after > 0) { b.pose = 'sit'; cat.halt(); cat.watch(P.x, P.y + .9, P.z); if (after - dt <= 0) { away(.6, 1.4); cat.state = 'walk' } }
    // Someone comes too close, or too fast: off it goes, and it looks back from a safe place.
    else if (spooked < 0 && !walk.seated && (d < room && walk.speed > 1.1 && !low || d < 3.4 && walk.speed > 2.9)) { const fast = walk.speed > 2.9; if (away(fast ? 2.7 : 1.35)) { cat.state = fast ? 'flee' : 'leave'; if (fast) hooks.hiss?.(cat) } spooked = fast ? 3 : 7 }
    else if (climb(cat)) { b.look = b.nod = 0; b.tailUp = .4 }
    else if (cat.state !== 'rest') { b.pose = cat.state === 'walk' ? 'stand' : 'wary'; b.ears = cat.state === 'walk' ? 0 : .8; b.look = b.nod = 0; if (!cat.busy) { const left = cat.state !== 'walk'; cat.state = 'rest'; cat.t = left ? rand(8, 14) : rand(12, 34); b.pose = left ? 'sit' : pick(['sit', 'lie', 'sit', 'lie', 'sniff']); if (left) cat.face(P.x, P.z) } }
    else {
      if (d < 5) { cat.watch(P.x, P.y + 1.1, P.z, .9); if (d < room + .6 && trust < .5 && !low) { b.ears = .35; if (b.pose === 'lie') b.pose = 'wary' } else if (b.pose === 'wary') b.pose = 'sit' } else { b.look = Math.sin(cat.t * .35) * .7; b.nod = 0; if (b.pose === 'wary') b.pose = 'sit' }
      if (cat.t < 0 && wish(cat)) cat.state = 'climb'
      else if (cat.t < 0) { const s = pick(spots.cat); if (cat.go(s[0] + rand(-.25, .25), s[1] + rand(-.25, .25))) cat.state = 'walk'; else cat.t = 3 }
    }
    cat.move(dt)
  }

  return { dog, cat, pets: [dog, cat], get trust() { return trust }, set trust(v) { trust = v }, get sniffed() { return sniffed },
    update(dt) { hark.t -= dt; runDog(dt); runCat(dt) },
    // A sound from over there: whoever is resting lifts its head towards it.
    hark(p, t = 4) { hark.p = p; hark.t = t },
    // The dog comes over to be stroked: `at` is a spot in front of the visitor, or nothing if it is close enough already.
    call(at) { game = guide = null; hello.dog = 0; dog.called = 6; dog.state = 'walk'; return at ? dog.go(at[0], at[1], 1.6) : (dog.halt(), true) },
    // A hand is held out to the cat. `hand` keeps being updated while it comes.
    offer(on, hand) { if (on && offer <= 0) { cat.halt(); offerT = 0; sniffed = 0 } offer = on ? 1 : 0; cat.hand = hand; if (on && cat.state !== 'rest') cat.halt(); if (on) cat.state = 'rest' },
    stroke(kind, on) { held[kind] = on; if (kind === 'dog') dog.called = 0; if (!on) { if (kind === 'dog') { hello.dog = 1.6; follow = Math.max(follow, 14); greet = 40 } else { after = 1.6; spooked = 6 } } },
    // Company by the fire. `spots`: knee, by, warm, catBy, fire, all [x, z].
    hearth(kind, spots) { hearth = kind ? { kind, spots, t: 0 } : null; if (kind) { guide = game = null; follow = 0; hello.dog = 0; dog.called = 0; dog.halt(); if (kind !== 'lean' && kind !== 'robot') { cat.halt(); spooked = 9; chase = null } } else { greet = 34; dog.state = 'rest'; dog.t = rand(7, 12); cat.t = rand(10, 18); cat.state = 'rest' } }, get company() { return hearth },
    chase(light) { if (!hearth && !chase && bowl <= 0 && offer <= 0 && !held.cat) chase = { light, at: [0, 0], t: 0 } }, get chasing() { return chase },
    meet(x, z) { dog.put(x, z); hello.dog = 1e4 },
    // `to` is where to stand, `look` what there is to see.
    lead(to, look) { guide = { x: to[0], z: to[1], look, stage: 'wait', t: 0, w: 0, set: 1.6 }; follow = 0; greet = 30; hello.dog = 0 }, get leading() { return guide?.stage }, stay() { guide = null },
    ready(ball) { guide = null; if (Math.hypot(walk.at.x - dog.pos.x, walk.at.z - dog.pos.z) < 14) game = { ball, stage: 'wait', t: 1 } }, fetch(ball) { game = { ball, stage: 'chase', t: .2 }; hooks.woof?.(dog) }, get playing() { return game?.stage },
    fill() { bowl = 26; trust = clamp(trust + .2, 0, 1) }
  }
}
