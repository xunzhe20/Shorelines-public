import * as THREE from 'three'

const { damp, clamp, smoothstep, lerp } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const FINGERS = ['i', 'm', 'r', 'p']
// How far each finger is bent, first to last, and the thumb.
const POSE = { rest: [.34, .40, .46, .52, .30], soft: [.20, .22, .26, .32, .10], cup: [.44, .46, .50, .54, .25], scratch: [.62, .66, .66, .60, .20], point: [.04, 1.35, 1.45, 1.45, .95], ball: [.62, .66, .70, .74, .55], clasp: [.95, .98, 1.0, 1.0, .75], fist: [1.16, 1.20, 1.22, 1.20, .95], pinch: [.62, .80, .92, 1.0, .62], open: [.02, .02, .05, .10, -.15] }

function bend(bones, now, pose, dt, extra = 0) {
  FINGERS.forEach((f, i) => { const c = now[i] = damp(now[i] ?? .4, pose[i] + extra * (1 + .25 * Math.sin(i * 1.7)), 11, dt); bones[f + 1].rotation.x = -c * .85; bones[f + 2].rotation.x = -c * 1.15; bones[f + 3].rotation.x = -c * .75 })
  const t = now[4] = damp(now[4] ?? .3, pose[4], 11, dt); bones.t1.rotation.set(-t * .35, -t * .25, -t * .5); bones.t2.rotation.set(-t * .15, -t * .75, 0); bones.t3.rotation.set(0, -t * .9, 0)
}

// The visitor's right arm. It grows out of the body's own shoulder, and the body's arm is put away while this one is out, so there is only ever one.
export function createHand(make, camera, person) {
  const c = make({ key: 'arm', cloth: true }), { object, bones } = c, now = [], UPPER = bones.arm.position.length(), FORE = bones.palm.position.length()
  object.visible = false; for (const m of c.meshes || [c.mesh]) m.receiveShadow = true; object.traverse(o => o.layers.set(1))
  let job = null, w = 0, t = 0, shake = 0, sink = 0, steep = 0, raise = 0; const wrist = V(), quat = new THREE.Quaternion(), q = new THREE.Quaternion(), arm = new THREE.Quaternion(), up2 = new THREE.Quaternion(), M = new THREE.Matrix4(), elbow = V(), shoulder = V(), home = V(), homeQ = new THREE.Quaternion(), X = V(), Y = V(), Z = V(), at = V(), way = V(), up = V(), aim = V(), aimQ = new THREE.Quaternion(), pole = V(), P = V(), N = V(), F = V(), side = V(), T = V(), nowQ = new THREE.Quaternion()
  // Turns a direction for the fingers and one for the back of the hand into a rotation.
  const facing = (out, f, n) => { Z.copy(f).negate().normalize(); X.crossVectors(n, Z).normalize(); Y.crossVectors(Z, X); return out.setFromRotationMatrix(M.makeBasis(X, Y, Z)) }
  // Where the wrist has to be for the middle of the palm to rest on a point.
  const rest = (p, f, n, lift, reach = .075) => { facing(aimQ, f, n); aim.copy(p).addScaledVector(Y, .019 + lift).addScaledVector(Z, reach) }

  // Places under the hand that must stay outside a body: palm, heel, thumb side, wrist, and the knuckles.
  const PALM = [[0, -.016, -.055], [-.030, -.015, -.080], [.030, -.014, -.075], [0, -.017, -.020], [0, -.017, .035], [-.036, -.022, -.040], [-.022, -.010, -.100], [.026, -.010, -.094]].map(a => V(...a))
  const least = skin => { let m = 1; for (const a of PALM) m = Math.min(m, skin.gap(T.copy(a).applyQuaternion(aimQ).add(aim))); return m }
  // Each finger closes until it feels the skin, and opens if it would go in.
  let out = 0; const TIP = { i: .021, m: .022, r: .021, p: .019 }, joint = V()
  function wrap(skin, dt, extra = 0) {
    FINGERS.forEach((f, i) => {
      const a = skin.gap(bones[f + 2].getWorldPosition(joint)) - .0095, b = skin.gap(bones[f + 3].getWorldPosition(joint)) - .0088, d = skin.gap(bones[f + 3].localToWorld(joint.set(0, 0, -TIP[f]))) - .0078, m = Math.min(a * 1.6, b * 1.15, d)
      let k = now[i] ?? .3; k += clamp(m * (m < 0 ? 26 : 9), m < 0 ? -.9 : -.1, .22) * Math.min(1, dt * 20); k = clamp(k, -.42, .95); now[i] = k; const e = k + extra * (1 + .3 * Math.sin(i * 1.7)); bones[f + 1].rotation.set(-e * .85, 0, [.05, .01, -.02, -.07][i] * -1); bones[f + 2].rotation.x = -Math.max(-.05, e) * 1.15; bones[f + 3].rotation.x = -Math.max(-.05, e) * .75
    })
    const tg = Math.min(skin.gap(bones.t2.getWorldPosition(joint)) - .013, skin.gap(bones.t3.getWorldPosition(joint)) - .0115, skin.gap(bones.t3.localToWorld(joint.set(-.008, 0, -.022))) - .009); out = clamp(out + clamp(tg, -.05, .008) * (tg < 0 ? -24 : -7) * Math.min(1, dt * 14), 0, .9)
    const th = now[4] = damp(now[4] ?? .3, .12 - out * .3, 8, dt); bones.t1.rotation.set(-th * .35 + out, -th * .25, -th * .5); bones.t2.rotation.set(-th * .15, -th * .75, 0); bones.t3.rotation.set(0, -th * .9, 0)
  }

  // What the hand holds is tied to the hand itself, after the arm has been solved: a thing in the fist follows the fist, and `lead` tells the next frame how far the wrist is from the working end.
  const lead = V(), knuckle = V(), hold = V(), holdQ = new THREE.Quaternion(), first = V(), last = V()
  const curl = (f, out) => { out.set(0, 0, 0); for (const n of [1, 2, 3]) out.add(bones[f + n].getWorldPosition(knuckle)); return out.add(bones[f + 3].localToWorld(knuckle.set(0, 0, -TIP[f]))).multiplyScalar(.25) }
  function gripped(o, q) {
    if (o.scoop) {
      // The handle runs along the hollow of the four closed fingers, from the little finger to the first.
      curl('i', first); curl('p', last); hold.copy(first).add(last).multiplyScalar(.5); F.copy(first).sub(last).normalize(); N.set(0, 1, 0).applyQuaternion(q); N.addScaledVector(F, -N.dot(F)).normalize(); facing(holdQ, F, N)
      hold.sub(knuckle.set(0, -.010, .100).applyQuaternion(holdQ)); o.scoop.hold(hold, holdQ, w > .06, o.full ?? 1); lead.set(0, -.012, -.050).applyQuaternion(holdQ).add(hold)
    } else { bones.i3.localToWorld(first.set(0, -.004, -TIP.i)); bones.t3.localToWorld(last.set(-.004, 0, -.022)); lead.copy(first).add(last).multiplyScalar(.5) }
    lead.sub(wrist).applyQuaternion(holdQ.copy(q).invert())
  }

  const jobs = {
    // Long strokes from the brow to the shoulders, following the real skin, and now and then a scratch behind the ears.
    stroke(o, dt) {
      const S = o.skin, T0 = 2.5, u = (t % T0) / T0, turn = Math.floor(t / T0), still = o.scratch && turn % 3 === 2; S.update()
      const go = smoothstep(u, .05, .66), back = smoothstep(u, .67, .97), k = still ? .36 + .02 * Math.sin(t * 2.6) : .16 + .50 * (go - back), off = still ? 0 : smoothstep(u, .64, .74) * (1 - smoothstep(u, .90, 1))
      S.at(k, P, N); at.set(0, 1, 0); N.lerp(at, .18).normalize()
      // The hand lies the way the forearm comes in, laid flat on the slope of the body.
      side.set(1, 0, 0).applyQuaternion(q); F.copy(P).sub(shoulder).addScaledVector(side, -.10); F.addScaledVector(N, -F.dot(N)).normalize()
      // Where the sleeve would run into the body, the wrist and the elbow come up until it is clear.
      let hit = -.02; for (const [s, r] of [[.0, .022], [.18, .028], [.42, .044], [.62, .047], [.85, .052]]) hit = Math.max(hit, r + .004 - S.gap(T.lerpVectors(wrist, elbow, s))); if (w > .5) { steep = clamp(steep + clamp(hit, -.012, .05) * 26 * dt, 0, .85); raise = clamp(raise + clamp(hit, -.010, .05) * 34 * dt, 0, 1.5) } F.multiplyScalar(Math.cos(steep)).addScaledVector(N, -Math.sin(steep)); N.addScaledVector(F, -N.dot(F)).normalize()
      const hover = off * .045 + (1 - smoothstep(w, .72, 1)) * .13; rest(P, F, N, hover - .004, .062); facing(nowQ, F, N); aimQ.copy(nowQ)
      // Pushed out until nothing of the palm is inside, then pressed down again until it touches.
      for (let n = 0; n < 4; n++) { const g = least(S); if (g < .001) aim.addScaledVector(N, Math.min(.03, .0015 - g)); else break }
      if (hover < .004) { sink = damp(sink, clamp(least(S) - .0015, 0, .02), 10, dt); aim.addScaledVector(N, -sink) } else sink = damp(sink, 0, 10, dt)
      if (w > .9 && !off) { const beat = still ? Math.floor(t * 4.8) : u > .06 ? turn * 100 : -1; if (beat >= 0 && beat !== o.beat) { o.beat = beat; o.brush?.(still) } }
      o.press?.(still ? .5 + .3 * Math.sin(t * 15) : (1 - off) * Math.sin(Math.min(1, u / .66) * Math.PI) * .8)
      wrap(S, dt, still ? .10 + .13 * Math.sin(t * 15) : off * -.12); return t > o.time && (u > .64 || still) ? 'end' : null
    },
    // An open hand, low and still, for someone who has not made up their mind.
    offer(o, dt) {
      camera.getWorldDirection(way); way.y = 0; way.normalize(); side.set(1, 0, 0).applyQuaternion(q); aim.copy(o.at()).addScaledVector(way, -.185); aim.y += Math.sin(t * 1.1) * .003; F.copy(way).setY(-.12); N.set(0, 1, 0).addScaledVector(side, .75); N.addScaledVector(F, -N.dot(F)).normalize(); facing(aimQ, F, N); bend(bones, now, POSE.soft, dt, .03 * Math.sin(t * .9)); return null
    },
    // One press with the first finger.
    press(o, dt) {
      F.copy(o.at).sub(shoulder).normalize(); N.set(0, 1, 0).addScaledVector(F, -F.y).normalize(); const d = smoothstep(t, .22, .34) * (1 - smoothstep(t, .42, .56))
      facing(aimQ, F, N); aim.copy(o.at).addScaledVector(F, -.215 + d * .028).addScaledVector(X, .03); bend(bones, now, POSE.point, dt); if (t > .34 && !o.done) { o.done = true; o.then?.() } return t > .5 ? 'end' : null
    },
    // Down to the ball, up with it, and hold on.
    take(o, dt) {
      const p = o.ball.mesh.position; if (!o.got) { F.copy(p).sub(shoulder).setY(-.35).normalize(); N.set(0, 1, 0); N.addScaledVector(F, -N.dot(F)).normalize(); rest(p, F, N, .10 * (1 - w) + .046, .085); bend(bones, now, w > .85 ? POSE.ball : POSE.open, dt); if (w > .97 || t > 1.1) { o.got = true; t = 0; o.then?.() } return null }
      camera.getWorldDirection(way); X.set(1, 0, 0).applyQuaternion(camera.quaternion); Y.set(0, 1, 0).applyQuaternion(camera.quaternion); aim.copy(camera.position).addScaledVector(way, .46).addScaledVector(X, .20).addScaledVector(Y, -.235 + Math.sin(t * 1.4) * .004)
      // Holding on longer draws the arm further back. That is the only sign of how far it will go.
      const c = api.draw; aim.addScaledVector(way, -.13 * c).addScaledVector(X, .035 * c).addScaledVector(Y, .125 * c + (c > .97 ? Math.sin(t * 23) * .0022 : 0)); facing(aimQ, F.copy(way).addScaledVector(Y, .55 + .75 * c), N.copy(Y).negate().addScaledVector(X, .30 * (1 - c)).addScaledVector(way, .4 * c)); bend(bones, now, POSE.ball, dt); return null
    },
    // Takes a small thing (or already has it), carries it to where it is wanted, and lets go. `held` is told where it is meanwhile.
    carry(o, dt) {
      if (o.from && !o.got) { o.from(joint); F.copy(joint).sub(shoulder).normalize(); N.set(0, 1, 0).addScaledVector(F, -F.y).normalize(); rest(joint, F, N, .030, .085); bend(bones, now, w > .8 ? POSE.ball : POSE.open, dt); if (w > .96 || t > 1.4) { o.got = true; t = 0; o.took?.() } return null }
      if (!o.got) { o.got = true; o.took?.() } o.to(joint); const k = smoothstep(t, o.from ? .12 : .45, o.from ? 1.0 : 1.1), high = Math.sin(k * Math.PI) * .10
      if (o.from) o.from(P); else P.copy(camera.position).addScaledVector(way.set(0, 0, -1).applyQuaternion(q), .34).addScaledVector(side.set(1, 0, 0).applyQuaternion(q), .24).setY(camera.position.y - .42)
      P.lerp(joint, k); P.y += high; F.copy(P).sub(shoulder).normalize(); N.set(0, 1, 0).addScaledVector(F, -F.y).normalize(); rest(P, F, N, .030, .085); const go = t > (o.from ? 1.05 : 1.15) + (o.wait || 0); bend(bones, now, go ? POSE.open : POSE.ball, dt); if (go && !o.done) { o.done = true; o.then?.() } return go && t > (o.from ? 1.35 : 1.45) + (o.wait || 0) ? 'end' : null
    },
    throw(o, dt) {
      camera.getWorldDirection(way); const x = V(1, 0, 0).applyQuaternion(camera.quaternion), y = V(0, 1, 0).applyQuaternion(camera.quaternion), a = Math.max(o.back || 0, smoothstep(t, 0, .22)), b = smoothstep(t, .24, .40)
      aim.copy(camera.position).addScaledVector(way, .44 - a * .20 + b * .46).addScaledVector(x, .22 + a * .06 - b * .14).addScaledVector(y, -.22 + a * .20 - b * .12); facing(aimQ, F.copy(way).addScaledVector(y, .6 + a * .7 - b * 1.5), N.copy(y).negate().addScaledVector(way, .5 * a)); bend(bones, now, t > .33 ? POSE.open : POSE.ball, dt)
      if (t > .33 && !o.done) { o.done = true; o.then?.() } return t > .52 ? 'end' : null
    },
    // Holds a tin scoop the way anyone would: the handle lies in the closed fist, the tin comes out beside the thumb, and the wrist rolls to pour. `gripped` below keeps the two together.
    pour(o, dt) {
      if (w < .9 && !o.set) t = 0; else o.set = true
      way.copy(o.at).sub(shoulder).setY(0).normalize(); side.set(-way.z, 0, way.x); shoulder.addScaledVector(way, -.10 * smoothstep(w, .2, .9)).addScaledVector(side, .04); const tip = smoothstep(t, .15, .75) * (1 - smoothstep(t, 2.05, 2.5)), a = lerp(-.12, .98, tip) + tip * Math.sin(t * 17) * .05
      // Forearm forward and a little inward; the back of the hand up, then rolled towards the thumb.
      F.copy(way).addScaledVector(side, -.30); F.y = -.34; F.normalize(); N.set(0, 1, 0).addScaledVector(F, -F.y).normalize(); X.crossVectors(N, Z.copy(F).negate()).normalize(); N.multiplyScalar(Math.cos(a)).addScaledVector(X, -Math.sin(a)).normalize()
      facing(aimQ, F, N); bend(bones, now, POSE.fist, dt); joint.copy(o.at); joint.y += .085 + (1 - tip) * .045; aim.copy(joint).sub(T.copy(lead).applyQuaternion(aimQ))
      o.full = 1 - smoothstep(t, .5, 1.8); if (t > .5 && !o.on) { o.on = true; o.start?.() } if (t > 2.0 && !o.done) { o.done = true; o.then?.() } return t > 2.5 ? 'end' : null
    },
    // Takes the edge of a page between finger and thumb and carries it over to the other side.
    leaf(o, dt) {
      const B = o.book; if (w < .93 && !o.got) t = 0; else o.got = true
      const u = smoothstep(t, .10, 1.05), turn = u * Math.PI * .97; o.turn(turn, joint); joint.addScaledVector(B.up, (1 - smoothstep(w, .55, .95)) * .09)
      // The hand comes from the reader's side, and leans over with the page.
      const c = Math.cos(turn * .30), d = Math.sin(turn * .30), x = (out, a, b) => out.copy(B.x).multiplyScalar(a * c - b * d).addScaledVector(B.up, a * d + b * c)
      x(F, -.42, -.50).addScaledVector(B.z, -.74).normalize(); x(N, .30, .85).addScaledVector(B.z, -.10); N.addScaledVector(F, -N.dot(F)).normalize(); facing(aimQ, F, N); bend(bones, now, t > 1.0 ? POSE.soft : POSE.pinch, dt)
      aim.copy(joint).sub(T.copy(lead).applyQuaternion(aimQ)); if (t > .30 && !o.heard) { o.heard = true; o.sound?.() } if (t > .92 && !o.done) { o.done = true; o.then?.() } return t > 1.12 ? 'end' : null
    },
    // Takes an offered foot, and shakes it.
    clasp(o, dt) {
      const p = o.at(); F.copy(p).sub(shoulder).normalize(); N.set(1, .25, 0).applyQuaternion(camera.quaternion); N.addScaledVector(F, -N.dot(F)).normalize(); shake = Math.sin(Math.max(0, t - .7) * 9.5) * .028 * smoothstep(t, .7, 1) * (1 - smoothstep(t, 2.1, 2.5)); o.move?.(shake)
      rest(p, F, N, .024, .075); bend(bones, now, w > .9 && t > .5 && t < 2.6 ? POSE.clasp : POSE.open, dt); return t > 2.8 ? 'end' : null
    }
  }
  const api = {
    object, body: c, get state() { return [steep, raise, wrist.toArray(), elbow.toArray(), shoulder.toArray()] }, get busy() { return !!job }, get kind() { return job?.kind }, get weight() { return w }, palm: V(), grip: new THREE.Quaternion(), draw: 0,
    do(kind, o = {}) { steep = raise = out = 0; lead.set(-.05, -.04, -.12); if (job && !job.ending) job.o.end?.(); job = { kind, o, ending: false }; t = 0; return true },
    get at() { return wrist }, more(s) { if (job?.kind === 'stroke') { job.o.time = t + s; job.ending = false } },
    end() { if (job && !job.ending) { job.ending = true; job.o.end?.() } },
    update(dt) {
      if (!job && w < .002) { object.visible = false; person.reaching = false; return }
      camera.updateMatrixWorld(); q.setFromAxisAngle(up.set(0, 1, 0), camera.rotation.y); person.object.updateMatrixWorld(true); person.shoulder(shoulder); person.rest3(home)
      if (job) { t += dt; if (!job.ending && jobs[job.kind](job.o, dt) === 'end') api.end(); else if (job.ending) bend(bones, now, POSE.rest, dt) }
      const want = job && !job.ending ? 1 : 0; w = want ? Math.min(1, w + dt * (job.kind === 'press' ? 5 : job.kind === 'throw' ? 9 : job.kind === 'leaf' ? 2.3 : job.kind === 'offer' ? 1.3 : 1.7)) : Math.max(0, w - dt * 2.4);
      if (!want && w === 0) { job?.o.scoop?.hold(null, null, false); job = null; object.visible = false; person.reaching = false; return }
      const k = w * w * (3 - 2 * w); object.visible = true; person.reaching = true
      // From hanging at the side, up and round, to where it is wanted.
      side.set(1, 0, 0).applyQuaternion(q); way.set(0, 0, -1).applyQuaternion(q); facing(homeQ, F.set(0, -.97, 0).addScaledVector(way, .22), side); wrist.lerpVectors(home, aim, k); const arc = Math.sin(k * Math.PI); wrist.y += arc * (job?.kind === 'stroke' ? .16 : .05); wrist.addScaledVector(side, arc * .08); quat.slerpQuaternions(homeQ, aimQ, smoothstep(k, .1, .85))
      // The shoulder follows a long reach, as it does when someone leans. The elbow stays out to the side.
      at.copy(wrist).sub(shoulder); let far = at.length(); const most = (UPPER + FORE) * .985; if (far > most) { shoulder.addScaledVector(at, Math.min(job?.kind === 'pour' ? .46 : .34, far - most) / far); at.copy(wrist).sub(shoulder); far = at.length(); if (far > most) { wrist.copy(shoulder).addScaledVector(at, most / far); far = most } } at.divideScalar(far)
      pole.copy(side).multiplyScalar(job?.kind === 'stroke' ? .95 : .55).addScaledVector(way, -.25); pole.y += lerp(-.8, job?.kind === 'stroke' ? -.30 + raise : -.7, k); pole.addScaledVector(at, -pole.dot(at)).normalize(); const u = clamp((UPPER * UPPER + far * far - FORE * FORE) / (2 * far), -UPPER, UPPER); elbow.copy(shoulder).addScaledVector(at, u).addScaledVector(pole, Math.sqrt(Math.max(0, UPPER * UPPER - u * u)))
      up.set(0, 1, 0).applyQuaternion(quat); way.copy(wrist).sub(elbow).normalize(); N.copy(up).addScaledVector(way, -up.dot(way)); if (N.lengthSq() < .02) N.set(0, 0, 1).applyQuaternion(quat).addScaledVector(way, -N.dot(way)); facing(arm, way, N.normalize())
      way.copy(elbow).sub(shoulder).normalize(); N.copy(pole).negate().addScaledVector(way, pole.dot(way)); up.set(0, 1, 0).applyQuaternion(arm); N.multiplyScalar(.15).add(up); N.addScaledVector(way, -N.dot(way)).normalize(); facing(up2, way, N)
      bones.upper.position.copy(shoulder); bones.upper.quaternion.copy(up2); bones.arm.quaternion.copy(up2.invert().multiply(arm)); bones.palm.quaternion.copy(arm.invert().multiply(quat)); object.updateMatrixWorld(true); c.sync?.(); if (job?.o.scoop || job?.kind === 'leaf') gripped(job.o, quat); api.palm.set(0, -.064, -.092).applyQuaternion(quat).add(wrist); api.grip.copy(quat)
    }
  }
  return api
}

// The hands that hang at the visitor's sides. They are only drawn while someone looks down at themselves.
export function createIdleHands(make, person) {
  const list = [['mitL', 1], ['mitR', -1]].map(([name, side]) => {
    const c = make({ key: 'arm', cloth: true }), g = new THREE.Group(), f = V(.04, -.97, -.20).normalize(), n = V(1, 0, 0).addScaledVector(f, -f.x).normalize(), z = f.clone().negate(), x = V().crossVectors(n, z), now = []
    c.object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, V().crossVectors(z, x), z)); c.object.position.set(.001, .012, 0); g.add(c.object); g.scale.x = side; { const { upper, arm } = c.bones, z = arm.position.z; upper.position.z += z; arm.position.set(0, 0, 0); upper.scale.setScalar(.001); arm.scale.setScalar(1000) } /* only hand and forearm: the rest is the body's own sleeve */ bend(c.bones, now, POSE.rest, 9); c.sync?.()
    c.mesh.userData.noShadow = true; c.mesh.layers.set(1); g.visible = false; person.bones[name].parent.add(g); g.position.copy(person.bones[name].position); return g
  })
  return v => { list[0].visible = v && !person.reaching; list[1].visible = v }
}
