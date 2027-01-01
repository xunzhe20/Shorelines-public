import * as THREE from 'three'
import { patch, dull, U } from './shared.js'
import { paint, solid } from './company.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createPet } from './creatures.js'

const rand = (a, b) => a + Math.random() * (b - a), { clamp, lerp } = THREE.MathUtils, smoothstep = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }, // also downwards, with a > b
  V = (...a) => new THREE.Vector3(...a)

// What may come by for someone who sits in the red chair and looks out to sea. Nothing here is drawn, or costs anything, until it happens.
export function createOffshore({ seat, sound, hooks, birds, make }) {
  const group = new THREE.Group(), dx = -Math.sin(seat.yaw), dz = -Math.cos(seat.yaw), lv = () => U.uLevel.value
  const out = (d, r, v) => v.set(seat.x + dx * d - dz * r, 0, seat.z + dz * d + dx * r) // `d` metres out to sea, `r` metres to the right
  // The clear pool right in front of the window: in from the right, a turn before the fallen stones, and out again a little nearer. Given as [right, out].
  const pool = new THREE.CatmullRomCurve3([[16, 14.6], [10, 14], [5.2, 13.5], [2.7, 13.1], [2.0, 12.3], [3.2, 11.6], [6.5, 11.3], [11, 10.8], [16, 10.2]].map(([r, d]) => out(d, r, V()))), LONG = pool.getLength()
  const shine = '{ vec3 r_ = reflect(-geometryViewDir, geometryNormal); reflectedLight.indirectDiffuse += ambient(inverseTransformDirection(r_, viewMatrix))*(.02+.32*pow(1.-abs(dot(geometryNormal, geometryViewDir)), 3.)); }', wet = patch(dull({ vertexColors: true }), { key: 'seaskin', light: shine }), arched = patch(dull({ vertexColors: true }), { key: 'seaback', light: shine, vertexHead: 'attribute float aBend;', vertex: 'transformed.y -= aBend*position.z*position.z;' })
  // Bodies are turned on a lathe, nose towards -z, then given fins.
  const lathe = (pts, seg, flat = 1) => new THREE.LatheGeometry(pts.map(([r, l]) => new THREE.Vector2(r, l)).reverse(), seg).rotateX(-Math.PI / 2).scale(1, flat, 1)
  const blade = (pts, y, t = .02) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2 + y) }
  let pod = null, cows = null, clan = null
  const makePod = () => {
    const top = [.055, .065, .080], low = [.11, .115, .125], b = lathe([[0, 1.06], [.022, 1.05], [.030, .88], [.075, .80], [.135, .62], [.185, .30], [.190, .02], [.150, -.36], [.082, -.72], [.036, -.95], [0, -1.0]], 12)
    const dorsal = blade([[-.02, .17], [.13, .30], [.19, .315], [.17, .15]], 0).rotateY(-Math.PI / 2), tail = blade([[0, -.03], [.27, .13], [.10, .05], [0, .08], [-.10, .05], [-.27, .13]], 0).rotateX(Math.PI / 2).translate(0, 0, .92), side = s => blade([[0, 0], [s * .20, .13], [s * .07, .13]], 0).rotateX(Math.PI / 2 + .5).translate(s * .13, -.08, -.40)
    const g = mergeGeometries([paint(b, low, top), paint(dorsal, top), paint(tail, top), paint(side(1), low), paint(side(-1), low)]); g.setAttribute('aBend', new THREE.InstancedBufferAttribute(new Float32Array(5), 1)); pod = new THREE.InstancedMesh(g, arched, 5); pod.frustumCulled = false; pod.visible = false; group.add(pod)
  }
  // A dugong and her calf: a long barrel of a body, a broad square muzzle turned down, short paddles and a tail like a crescent.
  const makeCows = () => {
    const low = [.13, .105, .085], top = [.070, .058, .048], b = lathe([[0, 1.02], [.07, .98], [.13, .80], [.24, .46], [.35, .06], [.385, -.34], [.33, -.72], [.245, -.96], [.215, -1.12], [.18, -1.28], [.10, -1.35], [0, -1.36]], 14, .92), P_ = (g, ...c) => paint(g, ...c)
    const lip = new THREE.SphereGeometry(1, 9, 7).scale(.165, .15, .13).rotateX(.5).translate(0, -.10, -1.30), nose = [-.05, .05].map(x => P_(new THREE.SphereGeometry(.028, 6, 5).translate(x, .115, -1.29), [.03, .025, .02])), eye = [-1, 1].map(x => P_(new THREE.SphereGeometry(.020, 6, 5).translate(x * .205, .05, -1.05), [.01, .01, .01]))
    const arm = k => P_(blade([[0, 0], [k * .34, .22], [k * .40, .36], [k * .28, .36], [k * .04, .20]], 0, .05).rotateX(Math.PI / 2 + .45).translate(k * .26, -.16, -.72), top)
    const one = new THREE.Group(), m = new THREE.Mesh(mergeGeometries([P_(b, low, top), P_(lip, low, top), ...nose, ...eye, arm(1), arm(-1)]), wet), tail = new THREE.Mesh(P_(blade([[0, -.16], [.14, -.04], [.46, .22], [.50, .32], [.20, .24], [0, .20], [-.20, .24], [-.50, .32], [-.46, .22], [-.14, -.04]], 0, .035).rotateX(Math.PI / 2), top), wet); tail.position.z = 1.04; one.add(m, tail); one.rotation.order = 'YXZ'
    const calf = one.clone(); calf.scale.setScalar(.50); one.scale.setScalar(1.12); cows = new THREE.Group(); cows.add(one, calf); cows.visible = false; group.add(cows)
  }
  // The fallen wall in front of the window, as a road: `r` is metres to the right, 3.6 is where it goes under.
  const road = r => 1.485 - .418 * clamp(r, -.2, 3.7), lane = r => 7.765 - .078 * r, right = (x, z) => -(x - seat.x) * dz + (z - seat.z) * dx
  // Their way out, as [right, out]: from behind the wall through the gap between the rocks.
  const away = new THREE.CatmullRomCurve3([[1.5, 9.6], [3.15, 11.6], [3.75, 15], [4.6, 20], [5.1, 24.5], [5.9, 30]].map(([r, d]) => V(r, d, 0))), AWAY = away.getLength(), angle_ = v => Math.atan2(Math.sin(v), Math.cos(v))
  const makeClan = () => { clan = [1, .80, .86, .74].map(k => { const o = createPet(make, 'otter'); o.object.rotation.order = 'YXZ'; o.k = k; o.object.scale.setScalar(k); o.object.visible = false; group.add(o.object); return o }) }
  // Foam where something breaks the surface: rings that widen and fade.
  const foam = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, uniforms: { uTime: U.uTime, uSky1: U.uSky1, uNoise: U.uNoise },
    vertexShader: 'attribute vec3 aF; uniform float uTime; varying vec2 v; varying float vA, vK; void main(){ v = position.xz; vA = (uTime-aF.x)/aF.y; vK = aF.z; float s = .35+.75*sqrt(clamp(vA, 0., 1.)); vec4 w = modelMatrix*instanceMatrix*vec4(position*s, 1.); gl_Position = projectionMatrix*viewMatrix*w; if (vA < 0. || vA > 1.) gl_Position = vec4(2., 2., 2., 1.); }',
    fragmentShader: 'uniform vec3 uSky1; uniform sampler2D uNoise; varying vec2 v; varying float vA, vK; void main(){ float r = length(v), n = mix(texture2D(uNoise, v*.35+vK).g, texture2D(uNoise, v*1.1-vK).g, .5); float a = (smoothstep(.5+.4*vA, .85, r)*smoothstep(1., .9, r)+.7*smoothstep(.7, .1, r)*(1.-vA)*(1.-vA))*smoothstep(.40, .66, n+.16*(1.-vA)); gl_FragColor = vec4(mix(uSky1, vec3(1.), .5)*.75, a*(1.-vA)*.55); }' }), 18)
  foam.geometry.setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array(54).fill(-99), 3)); foam.frustumCulled = false; foam.layers.set(1); foam.renderOrder = 6; foam.visible = false; group.add(foam); let fn = 0, foamTill = 0
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = V(), P2 = V(), S1 = V(1, 1, 1)
  const splash = (x, z, size, life = 3) => { const i = fn++ % 18; foam.setMatrixAt(i, M.compose(P2.set(x, lv() + .03, z), Q.identity(), V(size, 1, size))); foam.instanceMatrix.needsUpdate = true; const a = foam.geometry.attributes.aF; a.setXYZ(i, U.uTime.value, life, Math.random()); a.needsUpdate = true; foam.visible = true; foamTill = Math.max(foamTill, U.uTime.value + life) }
  // A breath: droplets thrown up that hang and drift.
  const BT = { value: -99 }, mist = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 90 }, Math.random), 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uT0: BT, uS: { value: 1 }, uPx: { value: 800 }, uSky1: U.uSky1 },
    vertexShader: 'uniform float uTime, uT0, uPx, uS; varying float v; void main(){ float a = (uTime-uT0-position.y*.5)/3.2, k = clamp(a, 0., 1.), u = 1.-pow(1.-k, 3.); vec4 w = modelViewMatrix*vec4((position.x-.5)*(.2+1.7*u)+k*.9, u*(2.2+1.6*position.z)-k*k*1.0, (position.z-.5)*(.2+1.2*u), 1.); gl_Position = projectionMatrix*w; v = step(0., a)*smoothstep(0., .06, k)*pow(1.-k, 1.6); gl_PointSize = uPx*uS*(.25+1.2*u)/max(-w.z, 1.); }',
    fragmentShader: 'uniform vec3 uSky1; varying float v; void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(mix(uSky1, vec3(1.), .55), smoothstep(1., 0., r)*v*.17); }' })); mist.frustumCulled = false; mist.layers.set(1); mist.renderOrder = 7; mist.visible = false; group.add(mist)
  // Light in the water after dark: tiny lives that glow where they are disturbed. Something swims through them.
  const N = 460, SEC = 14, GT = { value: -99 }, path = (k, v) => pool.getPointAt(k, v)
  const trail = new THREE.Points((() => { const g = new THREE.BufferGeometry(), a = [], b = []; for (let i = 0; i < N; i++) { const k = i / N; path(k, P); const s = .55 * Math.random() ** .7, q = Math.random() * 6.283; a.push(P.x + Math.cos(q) * s, 0, P.z + Math.sin(q) * s); b.push(k * SEC, Math.random()) } return g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)).setAttribute('aB', new THREE.Float32BufferAttribute(b, 2)) })(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uT0: GT, uPx: { value: 800 }, uLevel: U.uLevel },
    vertexShader: 'attribute vec2 aB; uniform float uTime, uT0, uPx, uLevel; varying float v; void main(){ float a = uTime-uT0-aB.x; vec4 w = viewMatrix*vec4(position.x+sin(a*.8+aB.y*6.)*.08*a*.3, uLevel+.04, position.z+cos(a*.7+aB.y*9.)*.08*a*.3, 1.); gl_Position = projectionMatrix*w; v = step(0., a)*(exp(-a*.42)+1.3*exp(-a*5.))*(.7+.3*sin(uTime*7.+aB.y*40.)); gl_PointSize = clamp(uPx*(.07+.34*aB.y*aB.y*aB.y+.04*a)/max(-w.z, 1.), 1., 60.)*step(.01, v); }',
    fragmentShader: 'varying float v; void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(vec3(.06, .74, .62)*(exp(-r*r*4.)+.8*exp(-r*r*40.))*smoothstep(1., .6, r)*v*.75, 1.); }' })); trail.frustumCulled = false; trail.layers.set(1); trail.renderOrder = 7; trail.visible = false; group.add(trail)
  // The light that answers, far out among the other ruins.
  const far = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uPx: { value: 800 } }, vertexShader: 'uniform float uPx; void main(){ vec4 w = modelViewMatrix*vec4(position, 1.); gl_Position = projectionMatrix*w; gl_PointSize = max(uPx*.060, 22.); }', fragmentShader: 'uniform float uK; void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(vec3(1.5, .72, .26)*(exp(-r*r*150.)*2.2+exp(-r*r*14.)*.30)*smoothstep(1., .7, r)*uK, 1.); }' })); out(46, -13.4, far.position).setY(3.4); far.frustumCulled = false; far.layers.set(1); far.renderOrder = 7; far.visible = false; group.add(far)

  let sat = false, t = 0, wait = 0, count = 0, last = null, act = null, a = 0, said = 0, blink = 0, lamp = 0, answered = false, fresh = false; const dive = []
  const acts = {
    // Far out, past the last walls, where it is deep. They come out from behind the tower at full speed, leap twice, long and low, and are gone along the coast.
    dolphins(dt) {
      if (!pod) makePod(); pod.visible = true; const SP = 5.7, LEAD = 3.0, late = [0, .42, 1.05, 1.62, 2.5], aside = [0, 3, -2, 5, 1], bend = pod.geometry.attributes.aBend; let last = 0
      for (let i = 0; i < 5; i++) {
        // One leap is a free throw: height sets how long it lasts. Before and after it the body rises out of, and sinks back to, the deep along the same line.
        const h = 2.15 - (i * 7 % 4) * .16, T = 2 * Math.sqrt(2 * h / 9.8), v0 = 4 * h / T, D = 1.9, sink = 2 * D / v0, gap = 1.35 + (i % 2) * .12, u = a - LEAD - late[i], r = 1.4 + SP * u + (i % 3) * .35
        let y = -9, vy = 0, arch = 0; for (const t0 of [0, T + gap]) { const q = u - t0; if (q >= 0 && q <= T) { y = -.25 + v0 * q - 4.9 * q * q; vy = v0 - 9.8 * q; arch = Math.sin(q / T * Math.PI) } else { const m = q < 0 ? -q : q - T; if (m < sink) { const e = -.25 - v0 * m + v0 * v0 * m * m / (4 * D); if (e > y) { y = e; vy = (q < 0 ? 1 : -1) * (v0 - v0 * v0 * m / (2 * D)) } } } }
        const on = y > -2.4; out(70 + aside[i], r, P); E.set(Math.atan2(vy, SP), Math.atan2(dz, -dx), (i % 2 ? .12 : -.10) * arch); pod.setMatrixAt(i, M.compose(P.setY(lv() + y), Q.setFromEuler(E), S1.setScalar(on ? 1.75 - i * .06 : .001))); bend.setX(i, .20 * arch + .05)
        const up = y > 0; if (up !== !!dive[i] && on) { dive[i] = up; splash(P.x, P.z, up ? 1.2 : 2.5, up ? 2.2 : 3.6); out(24, 6, P2); if (up) { sound.breath(P2.x, P2.z, .5); if (i === 0 || i === 3) { BT.value = U.uTime.value; mist.position.copy(P).setY(lv() + .3); mist.scale.setScalar(.8); mist.material.uniforms.uS.value = .9; mist.visible = true } } else sound.splash(P2.x, P2.z, .8) }
        last = Math.max(last, LEAD + late[i] + 2 * T + gap + 1)
      }
      if (a > .5 && a - dt <= .5) { out(24, 5, P); sound.breath(P.x, P.z, .5); out(70, 2.6, P); splash(P.x, P.z, 1.6, 4) }
      pod.instanceMatrix.needsUpdate = bend.needsUpdate = true; if (a > LEAD + 1.5 && a - dt <= LEAD + 1.5) hooks.seen?.('dolphins'); if (a > last + 1) { pod.visible = mist.visible = false; return true }
    },
    // A dugong comes in over the seagrass with her calf. They graze, come up for air, and go down again without a sound.
    dugong(dt) {
      if (!cows) makeCows(); cows.visible = true; const airs = [3.6, 10, 16.5], END = 22
      cows.children.forEach((c, i) => {
        const u = a - i * .8, r = lerp(6.4, 1.9, 1 - (1 - clamp(u / 23, 0, 1)) ** 1.7) + i * .25, d = 12.7 + .5 * Math.sin(u * .19) - i * .95; let up = 0, roll = 0; for (const b of airs) { up = Math.max(up, smoothstep(u, b - 2.2, b - .3) * smoothstep(u, b + 3.8, b + 1.5)); roll += smoothstep(u, b + 1.0, b + 2.4) * smoothstep(u, b + 4.6, b + 2.8) }
        const gone = smoothstep(a, END - 3, END), k = c.scale.x; out(d, r, P); c.position.set(P.x, lv() - lerp(.78, .17, up) * (i ? .62 : 1) - gone * .9 + .02 * Math.sin(u * 1.1), P.z); c.rotation.set(.13 * up * (1 - roll) - .30 * roll, Math.atan2(-dz, dx) + .16 * Math.cos(u * .19), .04 * Math.sin(u * .5)); c.children[1].rotation.x = .28 * Math.sin(u * (i ? 2.6 : 1.7)) - .45 * roll
        for (const b of airs) if (u > b && u - dt <= b) { const nx = P.x + dz * 1.3 * k, nz = P.z - dx * 1.3 * k; if (!i) { BT.value = U.uTime.value; mist.position.set(nx, lv() + .10, nz); mist.scale.setScalar(.34); mist.material.uniforms.uS.value = .26; mist.visible = true } sound.breath(nx, nz, i ? .5 : 1.0); splash(P.x, P.z, i ? .7 : 1.3, 4); if (!i && b < 5) hooks.seen?.('dugong') }
        if (up > .3 && Math.random() < dt * 1.1) { const q = rand(-1, 1) * k; splash(P.x - dz * q, P.z + dx * q, rand(.3, .6), 3) }
      })
      if (a > END) { cows.visible = mist.visible = false; return true }
    },
    // The otters use the fallen wall as a road. Up in single file, off the far side one after another, and away out to sea. The smallest has to think about it.
    otters(dt) {
      if (!clan) makeClan(); const V0 = .74, last = clan.length - 1; let busy = false
      clan.forEach((o, i) => {
        const L = o.size * o.k, edge = .75, start = 4.6, go = i * 1.3 + (i === last ? .6 : 0), way = (start - edge) / V0, think = i === last ? 3.7 : .40, t0 = go + way, t1 = t0 + think, T = .86, u = a - go; let r = start, d, y, yaw, tilt = 0, speed = 0, sw = 0, nod = 0, look = 0, pose = 'stand', show = u > 0
        const along = Math.atan2(dz, -dx) + Math.PI, off = -.42 + i * .05, side = Math.atan2(-dx, -dz) + off + Math.PI * 0, turned = along + Math.atan2(Math.sin(side - along), Math.cos(side - along))
        if (a < t0) { r = start - V0 * Math.max(0, u); d = lane(r); sw = smoothstep(r, 3.45, 3.95); const g = road(r); y = lerp(g, lv() - L * 1.40, sw); yaw = along; tilt = lerp(.39, -.02, sw); speed = V0; if (r < 3.5 && !o.out) { o.out = true; out(d, r, P); splash(P.x, P.z, .5, 2.2); sound.splash(P.x, P.z, .35) } }
        else if (a < t1) {
          const q = a - t0, turn = smoothstep(q, 0, .40); let back = 0; if (i === last) { back = smoothstep(q, 1.2, 1.7) * smoothstep(q, 3.1, 2.5); nod = q < 1.1 || q > 1.9 && q < 2.6 ? -.55 : .1; look = q > 1.2 && q < 2.1 ? .9 : 0; if (q > 1.3 && !o.said) { o.said = true; out(7.7, .7, P); sound.otter(P.x, P.z, false) } }
          r = edge + back * .30; d = lane(r); y = road(r); yaw = along + (turned - along) * turn * (1 - back * .35); tilt = lerp(.39, .10, turn); speed = back > 0 && back < 1 ? .3 : 0; pose = q > think - .25 ? 'creep' : 'stand'
        }
        // A long jump, up and out over the far side.
        else if (a < t1 + T) { const k = (a - t1) / T; r = edge + .75 * k; d = lerp(lane(edge), 9.6, k); const up = 1.9, y0 = road(edge), y1 = lv() - .30, B = y0 - y1; y = y0 + up * k * T - (B + up * T) * k * k; yaw = turned; tilt = Math.max(-.80, Math.atan2(up - 2 * (B + up * T) * k / T, 2.3) * .8); pose = 'dive'; sw = 1; if (!o.jumped) { o.jumped = true; o.legs.jump() } }
        // Under for a moment, then a head, a back and a wake, getting smaller.
        else {
          const q = a - t1 - T, pace = i === last ? 2.0 : 1.35 + i * .05, s_ = .2 + pace * q, k = s_ / AWAY; if (!o.wetted) { o.wetted = true; out(9.6, edge + .75, P); splash(P.x, P.z, .95 * o.k + .1, 2.6); sound.splash(P.x, P.z, .75) }
          show = k < 1; const c = Math.min(k, .999), side_ = (i - 1.5) * .42 * smoothstep(q, .5, 3); away.getPointAt(c, P); away.getTangentAt(c, P2); r = P.x + side_; d = P.y; const wx = dx * P2.y - dz * P2.x, wz = dz * P2.y + dx * P2.x; yaw = Math.atan2(-wx, -wz); const under = smoothstep(q, 1.5, .9) + smoothstep(k, .93, .99); y = lv() - L * 1.40 - under * .40 + .012 * Math.sin(U.uTime.value * 2.1 + i); sw = 1; pose = under > .5 ? 'dive' : 'float'; tilt = under > .1 && q < 2 ? .25 : .10
          if (show && under < .4 && (o.wake = (o.wake || 0) - dt) < 0) { o.wake = .55; out(d, r, P); splash(P.x + dx * -.35, P.z + dz * -.35, .30, 1.9) }
        }
        out(d, r, P); P.y = y; o.object.visible = show; if (!show) { o.was = null; return } busy = true
        if (!o.was) { o.was = P.clone(); o.legs.jump(); o.yaw = yaw } const vx = (P.x - o.was.x) / Math.max(dt, .001), vz = (P.z - o.was.z) / Math.max(dt, .001), rate = angle_(yaw - o.yaw) / Math.max(dt, .001); o.was.copy(P); o.yaw = yaw; o.object.position.copy(P); o.object.rotation.y = yaw
        const fl = sw > .5; o.pose = pose === 'stand' && fl ? 'float' : pose; o.float = fl ? 1 : 0; o.wave = fl ? .8 : 0; o.look = look; o.nod = nod; const F = o.free; F.fore = F.hind = THREE.MathUtils.damp(F.fore, fl ? 1 : 0, 12, dt); F.foreAt = [-.85, .30, -.5, 0]; F.hindAt = [-1.0, .1, -.6, 0]
        o.update(dt, { x: P.x, z: P.z, y: P.y, yaw, rate, speed: fl ? 0 : speed, vx, vz, tilt, ground: (x, z) => road(right(x, z)) })
      })
      if (a > 6 && a - dt <= 6) hooks.seen?.('otters'); if (a > 16 && !busy) { for (const o of clan) { o.object.visible = false; o.was = null; o.wake = 0; o.out = o.said = o.jumped = o.wetted = false } return true }
    },
    glow(dt) { if (!trail.visible) { GT.value = U.uTime.value; trail.visible = true } if (a > 1 && a - dt <= 1) sound.glow(); if (a > 9 && a - dt <= 9) hooks.seen?.('glow'); if (Math.floor(a / 4.2) !== Math.floor((a - dt) / 4.2) && a < SEC) sound.glow(); if (a > SEC + 6) { trail.visible = false; return true } },
    // Dark for a moment. Then a light, twice, and it stays.
    light(dt) { lamp = a < 3 ? 0 : a < 4 ? 1 : a < 5 ? 0 : a < 6 ? 1 : a < 7.4 ? 0 : 1; if (a > 3 && a - dt <= 3 || a > 5 && a - dt <= 5) sound.answer(); if (a > 8 && a - dt <= 8) { answered = true; hooks.seen?.('light') } return a > 16 }
  }
  const choose = () => { if (hooks.ending() && hooks.dark() && !answered) return 'light'; const l = ['dolphins', 'dugong', 'otters', 'glow'].filter(k => k !== last && (k !== 'glow' || hooks.dark())); const n = l.filter(k => !seen_.has(k)), m = n.length ? n : l; return m[Math.floor(Math.random() * m.length)] }
  const seen_ = new Set(), begin = k => { act = last = k; seen_.add(k); a = 0; for (const i in dive) dive[i] = false }
  return {
    // Where to look while something is out there, and how closely.
    look(out3) { if (!sat || !act || a < (act === 'light' ? 0 : act === 'dolphins' ? .2 : .8)) return 0; if (act === 'light') out3.copy(far.position); else if (act === 'dolphins') out(70, lerp(5.5, 14, smoothstep(a, 4, 9)), out3).setY(1.9); else if (act === 'otters') { const f = smoothstep(a, 13.6, 16.5); out(lerp(7.7, 15, f), lerp(lerp(2.4, 1.7, smoothstep(a, 1, 6)), 3.8, f), out3).setY(lerp(.80, .35, f)) } else if (act === 'dugong') out(12.4, lerp(4.4, 3.1, clamp(a / 12, 0, 1)), out3).setY(lv() + .35); else out(12.8, 3.6, out3).setY(lv() + .5); return act === 'otters' && a > 9.5 ? 2.5 : { light: 1.7, glow: 1.35, dolphins: 3.1, otters: 2.0, dugong: 2.1 }[act] },
    group, get act() { return act }, begin, far, set lit(v) { answered = v },
    sit() { sat = true; t = 0; wait = count++ ? rand(2.2, 3.6) : 2; fresh = true; said = 0 }, stand() { sat = false },
    update(dt, px) {
      for (const m of [mist, trail, far]) if (m.visible) m.material.uniforms.uPx.value = px; if (foam.visible && U.uTime.value > foamTill) foam.visible = false
      const want = answered && hooks.dark() ? act === 'light' ? lamp : 1 : act === 'light' ? lamp : 0; blink = THREE.MathUtils.damp(blink, want, act === 'light' ? 14 : 2, dt); far.visible = blink > .01; if (far.visible) far.material.uniforms.uK.value = blink * (.88 + .12 * Math.sin(U.uTime.value * 5.3) * Math.sin(U.uTime.value * 3.1))
      if (act) { a += dt; if (acts[act](dt)) { act = null; t = 0; wait = rand(8, 15) } return }
      if (!sat) return; t += dt
      // A sign first: birds go up, and the water moves where something is coming.
      if (!said && t > wait - (fresh ? 1.6 : 3)) { said = 1; if (!(hooks.ending() && !answered && hooks.dark())) { birds?.(); out(12.6, 3.4, P); splash(P.x, P.z, 1.4, 4); splash(P.x + 1.2, P.z + .7, .9, 5); sound.stir(P.x, P.z) } }
      if (t > wait) { said = 0; fresh = false; begin(choose()) }
    }
  }
}
