import * as THREE from 'three'
import { findPath } from './path.js'
import { SCREEN } from './screen.js'

const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), { damp, clamp } = THREE.MathUtils

// The survey robot goes about its own work: bench, crossing, the fitted corner or the tide rail, and back.
// `stops` gives world positions as [x, z]; `looks` gives what it studies at each as [x, y, z].
export function createSurveyor(robot, { places, walk, level, stops, looks, hooks = {} }) {
  const pos = robot.object.position, start = stops.dock; robot.object.rotation.order = 'YXZ'; pos.set(start[0], places.top(...start).y, start[1])
  let clockAt = 0, again = null, foot = pos.y, floor = null, queue = [], speed = 0, yaw = 2.2, stuck = 0, pitch = 0, stage = 'dock', state = 'rest', t = 3, rounds = 0, greet = 0, since = 0, sway = 0, seen = 1, stepAt = 0, tries = 0
  // A thin fan of light that passes once over whatever is being measured.
  const fan = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -.62, -.02, -1, .62, -.02, -1], 3)).setAttribute('aK', new THREE.Float32BufferAttribute([1, 0, 0], 1)), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'attribute float aK; varying float v; varying float x; void main(){ v = aK; x = position.x/.62; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: 'uniform float k; varying float v, x; void main(){ gl_FragColor = vec4(vec3(1., .36, .12)*k*(.015+.12*v*v + .55*smoothstep(.05, .0, v)), 1.); }' }))
  fan.visible = false; fan.userData.noShadow = true; fan.layers.set(1); fan.position.set(.06, .09, -.19); robot.head.add(fan)
  const aim = new THREE.Vector3(), open = walk.open(.10, .30, 1.0, .22), tight = walk.open(.20, .42, 1.0, .30); let loose = 0
  const go = p => {
    const from = { x: pos.x, z: pos.z, y: foot, on: floor }, to = { x: p[0], z: p[1] }, end = l => l.length ? Math.hypot(l[l.length - 1].x - p[0], l[l.length - 1].z - p[1]) : 99; stuck = 0; loose = 0; state = 'walk'; queue = findPath(from, to, open, 5000, 1.3)
    if (end(queue) > .8) { const l = findPath(from, to, tight, 5000, 1.3); if (end(l) < end(queue) - .5) queue = l }
    // Wedged between stones: out to the nearest good ground first, then on.
    if (!queue.length) { const o = walk.free(pos, open); if (o) { queue = [o]; loose = 3; again = p } }
  }
  const near = (p, r = .7) => Math.hypot(p[0] - pos.x, p[1] - pos.z) < r
  // Its day: mostly surveying the repairs, then a wander along the shore, and only now and then back to charge.
  const DAY = ['survey', 'survey', 'wander', 'survey', 'survey', 'wander', 'survey', 'wander', 'dock'], REST = { survey: 15, wander: 6, dock: 16 }; let turn = 0, kind = 'dock', spots = [], roam = null, listen = false, ask = null, guest = null
  const log = []
  const place = () => kind === 'ask' ? ask.at : kind === 'guest' ? guest.at : kind === 'wander' ? roam : stops[stage]
  const next = () => {
    if (kind === 'survey') { rounds = Math.min(6, rounds + 1); seen = 0; log.push({ stage, at: performance.now() }) }
    ask = null; if (guest) { kind = stage = 'guest'; tries = 0; go(place()); return }
    kind = DAY[turn++ % DAY.length]; tries = 0
    if (kind === 'wander') { const l = stops.wander.filter(p => !roam || Math.hypot(p[0] - roam[0], p[1] - roam[1]) > 1); roam = l[Math.floor(Math.random() * l.length)]; stage = 'wander' }
    // Every repair in turn. The ones that are under water at high tide wait.
    else if (kind === 'survey') { if (!spots.length) spots = Object.keys(looks).filter(k => k !== 'dock'); const i = Math.max(0, spots.findIndex(k => !stops[k][2] || level() < stops[k][2])); stage = spots.splice(i, 1)[0] }
    else stage = 'dock'
    go(place())
  }
  return {
    robot, pos, get speed() { return speed }, get state() { return state }, get stage() { return stage }, get rounds() { return rounds }, get resting() { return state === 'rest' },
    get kind() { return kind }, get scanning() { return state === 'rest' && greet <= 0 && (kind === 'survey' && t > 1.5 && t < 12.5 || kind === 'ask' && t > 1.2 && t < 10.2) },
    // Someone points at something: it goes there, looks, and keeps a picture. `at` is where to stand, `look` what to look at.
    study(o) { ask = o; kind = stage = 'ask'; tries = 0; o.shot = false; go(o.at) }, get asked() { return ask },
    // By the fire, with the others. `at` is its place, `look` the fire.
    join(o) { guest = o; kind = stage = 'guest'; tries = 0; ask = null; go(o.at) }, leave() { if (guest) { guest = null; if (kind === 'guest') { state = 'rest'; stage = 'dock'; kind = 'rest'; t = 6 } } }, get joined() { return !!guest && kind === 'guest' && state === 'rest' },
    // Where its light falls: the thing itself, moved along with the sweep.
    light(out) { const l = kind === 'ask' ? ask.look : looks[stage]; if (!l) return null; const dx = l[0] - pos.x, dz = l[2] - pos.z, r = Math.min(1.5, Math.hypot(dx, dz)), a = Math.atan2(dx, dz) + Math.sin(clockAt * 1.9) * .55; out[0] = pos.x + Math.sin(a) * r; out[1] = pos.z + Math.cos(a) * r; return out },
    skip() { t = 0 },
    // Its own notes: what it read last and when, how far it is through its day, and what comes after this.
    get log() { return log }, get battery() { return 100 - turn % DAY.length * 9 }, get ahead() { return DAY[turn % DAY.length] },
    // It stands still and holds its head up while someone reads its memory.
    listen(v) { listen = v },
    // Someone says hello: it stops, stands up, tilts its head, offers a foot and bows. Then it goes back to work.
    hail(v = 7.6) { if (greet <= 0) { greet = v; hooks.hello?.(pos) } }, get greeting() { return greet > 0 }, get offered() { return greet > 0 && since > 1.5 && since < 5.0 }, shake(v) { sway = v },
    update(dt) {
      const P = walk.at, d = Math.hypot(P.x - pos.x, P.z - pos.z); let want = 0; if (greet <= 0 && !listen && kind !== 'guest') t -= dt; clockAt += dt
      robot.roll = robot.cheer = robot.bow = robot.paw = 0
      if (greet > 0) {
        greet -= dt; since += dt; const off = angle(Math.atan2(-(P.x - pos.x), -(P.z - pos.z)) - yaw); yaw += off * (1 - Math.exp(-3.2 * dt)); robot.gaze = [clamp(off, -1.1, 1.1), since > 5.0 ? 0 : .34]; robot.crouch = damp(robot.crouch, 0, 5, dt)
        robot.cheer = since > .5 && since < 6 ? 1 : 0; robot.roll = since < 1.7 ? .30 : since < 5 ? -.12 : 0; robot.paw = since > 1.3 && since < 5.0 ? 1 + sway * 4 : 0; robot.bow = since > 5.2 && since < 6.7 ? 1 : 0
        speed = damp(speed, 0, 7, dt); pos.y = damp(pos.y, foot, 9, dt); robot.object.rotation.y = yaw; robot.object.rotation.x = damp(robot.object.rotation.x, 0, 4, dt); if (fan.visible) { fan.visible = false; hooks.scan?.(pos, false) } robot.update(dt, speed); if (greet <= 0) { since = 0; if (state === 'rest') t = Math.max(t, 5) } return
      }
      if (listen) { const off = angle(Math.atan2(-(P.x - pos.x), -(P.z - pos.z)) - yaw); if (Math.abs(off) > .5) yaw += off * (1 - Math.exp(-2.4 * dt)); robot.gaze = [clamp(off, -1.1, 1.1), .42]; robot.crouch = damp(robot.crouch, .2, 3, dt); speed = damp(speed, 0, 7, dt); pos.y = damp(pos.y, foot, 9, dt); robot.object.rotation.y = yaw; if (fan.visible) { fan.visible = false; hooks.scan?.(pos, false) } robot.update(dt, speed); return }
      if (seen < 1) seen = Math.min(1, seen + dt / 5); SCREEN.uSeen.value = rounds ? seen : 0; SCREEN.uRounds.value = rounds
      if (queue.length) {
        const g = queue[0], dx = g.x - pos.x, dz = g.z - pos.z, l = Math.hypot(dx, dz)
        if (l < .16) queue.shift()
        else {
          const off = angle(Math.atan2(-dx, -dz) - yaw); yaw += off * (1 - Math.exp(-3.4 * dt))
          // It slows on rough or wet ground, and waits for whoever is in its way.
          const wet = level() - foot > .02 || floor === 'Ruin', ahead = d < 1.35 && Math.cos(angle(Math.atan2(-(P.x - pos.x), -(P.z - pos.z)) - yaw)) > .35
          want = ahead && !walk.seated ? 0 : (wet ? .52 : .82) * (Math.abs(off) > .8 ? .2 : 1) * (queue.length > 1 ? 1 : Math.min(1, l * 1.8 + .2))
          if (ahead) { stuck += dt * .25; robot.gaze = [clamp(angle(Math.atan2(-(P.x - pos.x), -(P.z - pos.z)) - yaw), -1.1, 1.1), -.35] } else robot.gaze = null
          const st = Math.min(speed * dt, l), x = pos.x + dx / l * st, z = pos.z + dz / l * st, s = places.stand(x, z, foot, null, 1.0) || loose > 0 && (q => q.y < foot + .45 ? q : { y: foot, name: null })(places.top(x, z)); loose -= dt
          if (s && speed > .02) { pos.x = x; pos.z = z; foot = s.y; floor = s.name; if (want) stuck = Math.max(0, stuck - dt) } else if (want) stuck += dt
          if (stuck > .9) { stuck = 0; const o = !ahead && walk.free(pos, open); if (o) { queue = [o]; loose = 3; again = place() } else { queue = []; if (++tries < 3) go(place()) } }
        }
      } else if (state === 'walk' && again) { const p = again; again = null; if (++tries < 4) go(p) }
      else if (state === 'walk') { state = 'rest'; t = kind === 'ask' ? 11.4 : near(place(), 1.6) ? REST[kind] ?? 4 : 2 }
      else if (t < 0) next()
      const look = kind === 'ask' ? ask.look : looks[stage]
      if (state === 'rest' && look) {
        const h = Math.atan2(-(look[0] - pos.x), -(look[2] - pos.z)), off = angle(h - yaw); if (Math.abs(off) > .06) { yaw += off * (1 - Math.exp(-1.8 * dt)) }
        const r = Math.hypot(look[0] - pos.x, look[2] - pos.z), sweep = this.scanning ? kind === 'ask' ? Math.sin(clockAt * 1.9) * .34 : Math.sin((12.5 - t) / 5.5 * Math.PI * 2) * .42 : 0
        // At rest it looks up at someone who comes close.
        robot.gaze = d < 1.9 && !this.scanning ? [clamp(angle(Math.atan2(-(P.x - pos.x), -(P.z - pos.z)) - yaw), -1.2, 1.2), .42] : [sweep, clamp(Math.atan2(look[1] - pos.y - .85, r), -.8, .6)]
      }
      else if (state === 'rest' && kind === 'guest') {
        // Sitting with the others, it looks at the fire, and now and then at whoever is there.
        const h = Math.atan2(-(guest.look[0] - pos.x), -(guest.look[2] - pos.z)), off = angle(h - yaw); if (Math.abs(off) > .06) yaw += off * (1 - Math.exp(-1.8 * dt)); const to = Math.sin(clockAt * .42) > .35 ? P : null; robot.gaze = to ? [clamp(angle(Math.atan2(-(to.x - pos.x), -(to.z - pos.z)) - yaw), -1.2, 1.2), .30] : [0, -.42]; robot.roll = to ? .16 : 0
      }
      else if (state === 'rest') robot.gaze = d < 1.9 ? [clamp(angle(Math.atan2(-(P.x - pos.x), -(P.z - pos.z)) - yaw), -1.2, 1.2), .42] : [Math.sin(t * .9) * .8, Math.sin(t * .6) * .2]
      robot.crouch = damp(robot.crouch, state === 'rest' ? kind === 'dock' || kind === 'guest' ? 1.25 : this.scanning ? .8 : .2 : 0, 2, dt)
      if (this.scanning !== fan.visible) { fan.visible = this.scanning; hooks.scan?.(pos, this.scanning) }
      if (kind === 'ask' && state === 'rest' && t < 4.2 && !ask.shot) { ask.shot = true; hooks.photo?.(ask) }
      if (fan.visible && look) { const end = kind === 'ask' ? 10.2 : 12.5; aim.set(...look); fan.material.uniforms.k.value = Math.min(1, (t - 1.2) * 2, (end - t) * 2); fan.scale.setScalar(Math.max(.5, robot.head.getWorldPosition(new THREE.Vector3()).distanceTo(aim)) / .85) }
      speed = damp(speed, want, 5, dt); pos.y = damp(pos.y, foot, 9, dt); robot.object.rotation.y = yaw
      const e = .24, tip = k => { const s = places.stand(pos.x - Math.sin(yaw) * e * k, pos.z - Math.cos(yaw) * e * k, foot, null, 1.0); return s && Math.abs(s.y - foot) < .35 ? s.y : foot }; if (speed > .05) pitch = Math.atan((tip(1) - tip(-1)) / (2 * e)); robot.object.rotation.x = damp(robot.object.rotation.x, pitch, 5, dt)
      robot.update(dt, speed); if (speed > .2 && (stepAt += speed * dt) > .30) { stepAt = 0; hooks.step?.(pos, floor) }
    }
  }
}
