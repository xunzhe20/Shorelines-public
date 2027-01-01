import * as THREE from 'three'
import { findPath } from './path.js'

const KEYS = { w: 'f', arrowup: 'f', s: 'b', arrowdown: 'b', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' }
const WADE = .56 // deepest water anyone will enter, in metres
const LEAP = 3.25, FALL = 9.2 // jump speed and gravity: about 57 cm high
const { damp, clamp } = THREE.MathUtils

// Everything about moving: keys, the phone joystick, jumping, crouching, sitting and looking.
export function createWalk({ canvas, camera, person, terrain, solids, places, start, level, edge, touch, calm, startYaw = -.36, on = {} }) {
  const pos = new THREE.Vector3(start[0], 0, -start[1]), eye = new THREE.Vector3()
  const held = new Set(), pointers = new Map(), stick = { x: 0, y: 0 }
  let yaw = startYaw, heading = startYaw, speed = 0, target = null, stuck = 0, run = false, moved = false, pinch = 0 , queue = [], goal = null, paused = false
  let foot = terrain.heightAt(start[0], -start[1]), floor = null, air = false, vy = 0, steps = 0
  let since = 0, lockable = null, grabbing = false
  let crouch = false, tall = 1.62, tilt = -.03, eyeY = 0, bob = 0, stride = 0, clock = 0, land = 0, seat = null, settle = 0, cursor = null, push = 0

  const cells = new Map(), key = (x, z) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`
  for (const [x, y, r] of solids) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = key(x + i * 3, -y + j * 3); cells.has(k) || cells.set(k, []); cells.get(k).push([x, -y, r]) }
  const within = (x, z) => { const ok = edge.inside(x, z, .45); if (!ok) on.edge?.(); return ok }
  // Returns where the feet would land, or null when water, a ledge or the boundary is in the way.
  const allowed = (x, z) => {
    const from = air ? Math.max(pos.y, foot) : foot, room = crouch ? 1.0 : 1.5
    // If anyone ever ends up wedged against a ledge, let them walk free.
    const s = places.stand(x, z, from, air ? null : floor, room) || (!floor && !places.stand(pos.x, pos.z, from, null, room) ? { y: terrain.heightAt(x, z), name: null } : null); if (!s) return null
    const depth = level() - s.y
    if (depth > WADE && !(level() - foot > WADE && s.y > foot)) return null
    return within(x, z) ? s : null
  }

  function step(dx, dz) {
    const ox = pos.x, oz = pos.z
    let x = ox + dx, z = oz + dz
    const p = { x, z }
    for (let pass = 0; pass < 2; pass++) { places.push(p); x = p.x; z = p.z; for (const [sx, sz, r] of cells.get(key(x, z)) || []) {
      const ex = x - sx, ez = z - sz, d = Math.hypot(ex, ez), min = r + .30
      if (d < min && d > 1e-4) { x = sx + ex / d * min; z = sz + ez / d * min }
    } p.x = x; p.z = z }
    let s
    if ((s = allowed(x, z))) { pos.x = x; pos.z = z }
    else if ((s = allowed(x, oz))) pos.x = x
    else if ((s = allowed(ox, z))) pos.z = z
    if (s) { foot = s.y; floor = s.name }
    return Math.hypot(pos.x - ox, pos.z - oz)
  }
  const surface = () => level() - foot > .04 ? 'water' : floor === 'Ruin' ? 'stone' : floor ? 'wood' : (terrain.maskAt(pos.x, pos.z)?.[1] ?? 0) > .5 ? 'litter' : 'sand'

  // Like `allowed`, but also says no inside obstacles. Used to plan a path without moving. `body` is how wide the walker is.
  // `sure` is for four feet: on broken stone the ground round the feet may not differ by more than this, so nobody ends up on top of a boulder.
  const open = (slack, wade = WADE, high = 1.45, sure = 0) => (x, z, y, name) => {
    for (const [sx, sz, r] of cells.get(key(x, z)) || []) if (Math.hypot(x - sx, z - sz) < r + .31 - slack) return null
    if (places.blocked(x, z, slack)) return null
    const s = places.stand(x, z, y, name, high); if (!s || (level() - s.y > wade && s.y <= y)) return null
    if (sure && s.name === 'Ruin') for (const [a, b] of [[.2, 0], [-.2, 0], [0, .2], [0, -.2]]) { const q = places.stand(x + a, z + b, s.y, null, high); if (!q || Math.abs(q.y - s.y) > sure) return null }
    return edge.inside(x, z, .5) ? s : null
  }
  // Good ground near `p` for someone with four feet, nearest first: at most a short jump up, and down as little as possible. `ok` has the last word, and is asked about a few of them only. `off` means off this stone, not along it.
  const free_ = (p, way, ok = () => true, far = 2.7, off = false) => {
    const l = []; for (let r = .35; r < far; r += .3) for (let k = 0; k < 14; k++) { const a = k * .4488 + r, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, g = places.top(x, z), up = g.y - p.y; if (up > .75 || up < -6 || off && g.name === 'Ruin' && up > -.3) continue; const s = way(x, z, g.y, g.name); if (s) l.push({ x, z, y: s.y, name: s.name, cost: r + Math.max(0, -up - 1.2) * 2 + Math.abs(up) * .4 }) }
    l.sort((a, b) => a.cost - b.cost); const seen = []; for (const o of l) { if (seen.some(q => Math.hypot(q.x - o.x, q.z - o.z) < .7 && Math.abs(q.y - o.y) < .3)) continue; seen.push(o); if (ok(o)) return o; if (seen.length > 4) break } return null
  }
  function go(x, z, again = 3) {
    goal = { x, z, again }
    const from = { x: pos.x, z: pos.z, y: foot, on: floor }; let line = findPath(from, { x, z }, open(0))
    // Squeezed into a corner: plan again with a slimmer body.
    for (const slack of [.08, .16]) if (!line.length) line = findPath(from, { x, z }, open(slack))
    queue = line.map(p => new THREE.Vector3(p.x, 0, p.z))
    target = queue.shift() || null; stuck = 0
  }
  const stop = () => { target = null; queue = [] }
  // Turning towards something and bending down to it. Any step, or a jump, lets go.
  let lean = null, free = 0; const release_ = () => { if (!lean) return; const o = lean; lean = null; o.leave?.() }
  const stand = () => { if (!seat) return; seat = null; on.stand?.(); person.object.visible = true }
  const jump = () => { if (paused) return; if (lean) { release_(); return } if (seat) { stand(); return } if (air) return; air = true; vy = LEAP; crouch = false; on.jump?.(surface()) }

  // Turning the view: it follows the mouse, or a finger dragged across the picture.
  let third = false, away = 0, room = 9, turned = 0, fine = 1, handAt = 0 // `fine` slows the turning down behind a long lens
  const turn = (dx, dy, k = 1) => { free = .9; handAt = performance.now(); yaw -= dx * .0045 * k * fine; tilt = clamp(tilt - dy * .0036 * k * fine, -1.32, 1.15) }
  const locked = () => document.pointerLockElement === canvas
  const grab = () => { if (touch || paused || locked()) return; grabbing = true; const no = () => { if (lockable === null) lockable = false }; if (!canvas.requestPointerLock) return no(); try { canvas.requestPointerLock()?.catch?.(no) } catch { no() } }
  document.addEventListener('pointerlockchange', () => { if (locked()) { lockable = true; since = performance.now() } })
  document.addEventListener('pointerlockerror', () => { if (lockable === null) lockable = false })
  const release = () => { if (locked()) document.exitPointerLock() ; cursor = null; push = 0 }

  canvas.addEventListener('pointerdown', e => {
    if (paused) return
    grabbing = false; if (!touch && !locked()) grab(); if (e.pointerType === 'touch') cursor = null
    if (!locked()) try { canvas.setPointerCapture(e.pointerId) } catch {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() })
    canvas.focus({ preventScroll: true })
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y) }
  })
  canvas.addEventListener('pointermove', e => {
    if (paused) return
    if (!touch) {
      // Some browsers report one large jump at the moment the pointer is taken.
      if (locked()) { if (performance.now() - since > 120) turn(Math.max(-120, Math.min(120, e.movementX)), Math.max(-120, Math.min(120, e.movementY)), .52); return }
      // Where the browser will not hold the pointer, follow it directly and keep turning near the sides.
      if (lockable) return
      if (cursor) turn(e.clientX - cursor.x, e.clientY - cursor.y, .95)
      cursor = { x: e.clientX, y: e.clientY }; const u = e.clientX / innerWidth; push = u < .10 ? (u - .10) / .10 : u > .90 ? (u - .90) / .10 : 0; return
    }
    const p = pointers.get(e.pointerId); if (!p) return
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch) on.wheel?.((pinch - d) * 2.5); pinch = d; p.t = 0
    } else turn(dx, dy)
  })
  canvas.addEventListener('pointerleave', () => { cursor = null; push = 0 })
  const up = e => {
    const p = pointers.get(e.pointerId); if (!p) return
    pointers.delete(e.pointerId); pinch = 0
    const tap = e.type === 'pointerup' && p.t && performance.now() - p.t < 450 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 9
    if (!tap || touch) return
    if (!grabbing || !lockable) on.click?.(); grabbing = false
  }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (paused) return; on.wheel?.(e.deltaY) }, { passive: false })
  addEventListener('keydown', e => {
    if (paused || e.ctrlKey || e.metaKey || e.altKey) return
    run = e.shiftKey
    if (e.key === ' ' && !e.target.closest?.('button, a, input')) { if (!e.repeat) jump(); e.preventDefault(); return }
    const k = KEYS[e.key.toLowerCase()]; if (k) { stand(); release_(); held.add(k); stop(); e.preventDefault() }
  })
  addEventListener('keyup', e => { run = e.shiftKey; held.delete(KEYS[e.key.toLowerCase()]) })
  addEventListener('blur', () => { held.clear(); run = false })

  const api = {
    pos, open, free: free_, stop,
    // Where the visitor really is: on the seat, while sitting.
    get at() { return seat ? chair.set(seat.x, seat.y - 1.0, seat.z) : pos }, jump, stand, grab, release, turn, surface,
    get target() { return target }, get speed() { return speed }, get heading() { return heading }, get low() { return crouch }, get yaw() { return yaw }, get paused() { return paused }, get foot() { return foot }, get on() { return floor }, get air() { return air }, get seated() { return !!seat }, get tilt() { return tilt },
    pause(v) { paused = v; held.clear(); pointers.clear(); stick.x = stick.y = 0; stop(); if (v) release(); else grab() },
    // The phone joystick: x to the right, y forward, both from -1 to 1. Pushed to the rim it runs.
    setStick(x, y) { if (Math.hypot(x, y) > .12) { stand(); release_(); stop() } stick.x = x; stick.y = y },
    duck(v = !crouch) { crouch = v; return crouch },
    // Settle on a seat: the view eases there and any step gets up again.
    sit(s) { stop(); held.clear(); seat = s; settle = 0; yaw = s.yaw; tilt = s.tilt ?? -.03; person.object.visible = false },
    walkTo: go, get tending() { return !!lean }, tend(o) { lean = o }, look(v) { yaw = v },
    place(x, z) { const s = places.top(x, z); pos.set(x, s.y, z); foot = s.y; floor = s.name; air = false; vy = 0; stop(); speed = 0 },
    restart() { stand(); release_(); crouch = false; api.place(start[0], -start[1]); api.face(startYaw); api.snap() },
    // Moves the eyes towards a direction by a share `k`; `quiet` is how long the visitor has left the view alone.
    set third(v) { third = v }, get away() { return Math.min(away, room) },
    ease(y, t, k) { yaw += Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)) * k; tilt += (t - tilt) * k }, get quiet() { return (performance.now() - handAt) / 1000 }, set fine(v) { fine = v },
    face(v) { yaw = v; tilt = -.03; heading = v },
    update(dt) {
      clock += dt
      if (push && !locked()) yaw -= Math.sign(push) * push * push * 1.7 * dt
      let f = held.has('f') - held.has('b') + stick.y, r = held.has('r') - held.has('l') + stick.x
      const tilted = Math.hypot(stick.x, stick.y), fast = run || tilted > .93
      let mx = -Math.sin(yaw) * f + Math.cos(yaw) * r, mz = -Math.cos(yaw) * f - Math.sin(yaw) * r, want = fast ? 4.0 : 2.1; if (tilted > .12 && !fast) want *= clamp(tilted * 1.15, .3, 1)
      if (tilted > 0 && tilted <= .12 && !held.size) mx = mz = 0
      if (target) { mx = target.x - pos.x; mz = target.z - pos.z; const d = Math.hypot(mx, mz); if (d < (queue.length ? .14 : .18)) target = queue.shift() || null; want = Math.min(want, d * 2.5 + (queue.length ? 1.2 : .3)); if (!target) mx = mz = 0 }
      if (seat) mx = mz = 0
      if (lean) { free = Math.max(0, free - dt); lean.at(eye); const o = api.at, up = seat ? 1.0 : tall, dx = eye.x - o.x, dz = eye.z - o.z, d = Math.hypot(dx, dz), k = free > 0 ? 0 : 1 - Math.exp(-3.4 * dt), g = Math.atan2(-dx, -dz) - yaw; yaw += Math.atan2(Math.sin(g), Math.cos(g)) * k; tilt += (clamp(Math.atan2(eye.y - o.y - up, d), -1.1, .4) - tilt) * k }
      const m = Math.hypot(mx, mz), depth = level() - foot
      if (depth > .05 && !air) want *= .62; if (crouch) want *= .5
      speed = damp(speed, m > 1e-3 ? want : 0, air ? 2 : 7, dt)
      if (m > 1e-3) {
        if (!moved) { moved = true; on.move?.() }
        const h = Math.atan2(-mx, -mz), t = Math.atan2(Math.sin(h - heading), Math.cos(h - heading))
        heading += t * (1 - Math.exp(-12 * dt))
        const went = step(mx / m * speed * dt, mz / m * speed * dt)
        if (target) { stuck = went < speed * dt * .3 ? stuck + dt : 0; if (stuck > .35) { if (goal.again) go(goal.x, goal.z, goal.again - 1); else stop() } }
      } else {
        if (speed > .05) step(-Math.sin(heading) * speed * dt, -Math.cos(heading) * speed * dt)
      }
      if (air) {
        vy -= FALL * dt; pos.y += vy * dt
        if (vy < 0 && pos.y <= foot) { air = false; land = Math.min(1, -vy / 4); vy = 0; pos.y = foot; on.land?.(surface(), land) }
      } else pos.y = damp(pos.y, foot, 14, dt)
      land = damp(land, 0, 7, dt)
      // Feet land about 1.9 times a second at a walk and 2.8 at a run, as real ones do. Going faster makes the strides longer, not the steps quicker.
      const beat = speed > .05 ? (.9 * Math.min(1, speed / 1.2) + .47 * speed) * dt : 0; if (!air && speed > .3) { const was = Math.floor(steps); steps += beat; if (Math.floor(steps) !== was) on.step?.(surface(), speed) }

      if (seat) {
        // The body is not drawn, but the arm that reaches out still needs its shoulder.
        person.object.position.set(seat.x + Math.sin(yaw) * .09, seat.y - 1.62, seat.z + Math.cos(yaw) * .09); person.object.rotation.y = yaw
        settle = damp(settle, 1, 2.2, dt); eye.set(seat.x, seat.y + (calm || seat.still ? 0 : Math.sin(clock * 1.1) * .004), seat.z)
        camera.position.lerp(eye, 1 - Math.exp(-(seat.quick ? 4.6 : 3.2) * dt)); const a = 1 - Math.exp(-5 * dt); spin.setFromEuler(turnTo.set(tilt, yaw, 0, 'YXZ')); camera.quaternion.slerp(spin, settle > .96 ? 1 : a); return
      }
      const behind = .09 + .12 * clamp(-tilt - .3, 0, 1); { const k = 1 - clamp(away / .6, 0, 1), go = away > .5 ? heading : yaw; turned += Math.atan2(Math.sin(go - turned), Math.cos(go - turned)) * (away > .5 ? 1 - Math.exp(-10 * dt) : 1); person.object.position.set(pos.x + Math.sin(yaw) * behind * k, pos.y - land * .03, pos.z + Math.cos(yaw) * behind * k); person.object.rotation.y = turned } person.update(dt, speed, air, Math.max(0, 1.62 - tall), beat / 2)
      // Eye height with a slight sway while walking, and barely any at rest.
      tall = damp(tall, lean?.high ?? (crouch ? .92 : 1.62), lean?.high ? 3.6 : 9, dt); eyeY = air ? pos.y + tall : damp(eyeY, pos.y + tall - land * .10, 11, dt); bob += beat * Math.PI; stride = damp(stride, calm || air ? 0 : Math.min(speed / 2.1, 1.3), 5, dt)
        const idle = calm ? 0 : 1, side = Math.cos(bob * .5) * .010 * stride
        eye.set(pos.x + Math.cos(yaw) * side, eyeY + Math.sin(bob) * .012 * stride + Math.sin(clock * 1.25) * .0022 * idle, pos.z - Math.sin(yaw) * side)
        camera.position.copy(eye); camera.rotation.set(tilt + Math.sin(bob + .6) * .0016 * stride + Math.sin(clock * .53) * .0009 * idle, yaw + Math.sin(clock * .37) * .0011 * idle, Math.cos(bob * .5) * .0030 * stride, 'YXZ')
        // From behind: out over the right shoulder, never through a wall, a stone or the ground.
        const wish = third && !lean ? 2.95 : 0; away = calm ? wish : damp(away, wish, 4.2, dt); if (away < .01) away = 0
        if (away) {
          const t = clamp(tilt, -.95, .42), up = .06 + Math.max(0, -t) * .25, cp = Math.cos(t), dx = Math.sin(yaw) * cp, dy = -Math.sin(t), dz = Math.cos(yaw) * cp, s = .38 * away / 2.95
          at.set(pos.x, eyeY - .10 * Math.min(1, away / 2), pos.z); to.set(at.x + dx * away + Math.cos(yaw) * s, at.y + dy * away + up * away / 2.95, at.z + dz * away - Math.sin(yaw) * s)
          const l = at.distanceTo(to); let free = Math.min(l, places.clear(at, to)); for (let k = .3; k < free; k += .15) { const q = k / l, x = at.x + (to.x - at.x) * q, y = at.y + (to.y - at.y) * q, z = at.z + (to.z - at.z) * q; if (y < terrain.heightAt(x, z) + .16 || solids.some(([a, b, r]) => r < 1.2 && y < 2.6 && Math.hypot(x - a, z + b) < r * .8 + .1)) { free = Math.max(.25, k - .2); break } }
          room = free < room ? free : damp(room, free, 3, dt); camera.position.lerpVectors(at, to, room / l); camera.rotation.set(t, yaw, 0, 'YXZ')
        }
    },
    snap() { pos.y = foot; eyeY = pos.y + tall; this.update(0) }
  }
  const chair = new THREE.Vector3(), spin = new THREE.Quaternion(), turnTo = new THREE.Euler(), at = new THREE.Vector3(), to = new THREE.Vector3()
  return api
}
