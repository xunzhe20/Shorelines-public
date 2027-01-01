import * as THREE from 'three'
import { patch, U, dull } from './shared.js'
import { createLegs, createSkin, bendTo } from './rig.js'

// Bodies made in tools/creatures.py: one skinned mesh each, posed in code.
export function readCreatures(buffer, coats = {}) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n
  const out = {}
  for (const h of head) {
    const [pos, nor, col, idx, wgt, tri, was] = h.data.map(([at, len, kind]) => new { f4: Float32Array, u2: Uint16Array, u1: Uint8Array, i1: Int8Array, i2: Int16Array }[kind](buffer, base + at, len))
    const geo = new THREE.BufferGeometry(); for (const [k, a, s, n] of [['position', pos, 3], ['normal', nor, 4, 1], ['color', col, 3, 1], ['skinIndex', idx, 4], ['skinWeight', wgt, 4, 1]]) geo.setAttribute(k, new THREE.BufferAttribute(a, s, !!n)); geo.setIndex(new THREE.BufferAttribute(tri, 1)); if (was) geo.setAttribute('aRest', new THREE.BufferAttribute(was, 4, true))
    out[h.name] = (o = {}) => {
      const list = h.bones.map(b => { const j = new THREE.Bone(); j.name = b.name; return j }), bones = {}, rest = {}
      h.bones.forEach((b, i) => { const p = b.parent < 0 ? [0, 0, 0] : h.bones[b.parent].at; list[i].position.set(b.at[0] - p[0], b.at[1] - p[1], b.at[2] - p[2]); if (b.parent >= 0) list[b.parent].add(list[i]); bones[b.name] = list[i]; rest[b.name] = list[i].position.clone() })
      // A coat is a picture of the animal from the side and from above, laid on by where each point sits on the resting body. Straight ahead, where neither picture can see, the painted colours take over.
      const k = h.coat && coats[h.name] && h.coat, [X0, X1, Y0, Y1] = k ? k.side : [0, 1, 0, 1], coat = k && {
        key: 'coat', uniforms: { uCoat: { value: coats[h.name] }, uFit: { value: new THREE.Vector4(1 / (k.s * (X1 - X0)), (k.x0 - X0) / (X1 - X0), -k.part / (k.s * k.H), (k.ground - Y0) / k.H * k.part) }, uFx: { value: new THREE.Vector4(...k.front[0]) }, uFy: { value: new THREE.Vector4(...k.front[1]) }, uUse: { value: k.use }, uTop: { value: 1 - ({ dog: .21, cat: .075, otter: .045, king: .02 }[h.name] * -k.part / (k.s * k.H) + (k.ground - Y0) / k.H * k.part) }, uSpan: { value: h.span || 1 }, uLay: { value: new THREE.Vector2(k.part / (k.s * k.H), (Y1 - Y0 + k.L) / k.H * k.part) } },
        vertexHead: 'attribute vec4 aRest; uniform float uSpan; uniform vec4 uFit; uniform vec2 uLay; uniform vec4 uFx, uFy; uniform float uUse; varying vec3 vFront; varying vec4 vLay; varying vec4 vRn;', vertex: 'vec3 r_ = aRest.xyz*uSpan; vLay = vec4(r_.z*uFit.x+uFit.y, 1.-(r_.y*uFit.z+uFit.w), r_.z*uFit.x+uFit.y, 1.-(abs(r_.x)*uLay.x+uLay.y)); vRn = vec4(normal, aRest.w); { vec4 q_ = vec4(abs(r_.x), r_.yz, 1.); vFront = vec3(dot(uFx, q_), 1.-dot(uFy, q_), smoothstep(uUse, uUse-.03, r_.z)); }',
        head: 'varying vec3 vFront; varying vec4 vLay, vRn; uniform sampler2D uCoat; uniform float uTop;',
        tint: `{ vec3 n_ = normalize(vRn.xyz), a_ = texture2D(uCoat, vLay.xy).rgb, b_ = texture2D(uCoat, vLay.zw).rgb, c_ = mix(a_, b_, smoothstep(.42, .80, n_.y)*smoothstep(uTop-.02, uTop+.03, vLay.y)); vec3 f_ = texture2D(uCoat, vFront.xy).rgb; vec3 p_ = vColor.rgb*mix(.80, 1.18, texture2D(uNoise, vFront.xy*vec2(9., 2.6)).b)*mix(.90, 1.09, texture2D(uNoise, vFront.xy*vec2(23., 7.)).g); c_ = mix(c_, mix(p_, f_, vFront.z*step(n_.z, 0.)), smoothstep(.42, .72, abs(n_.z))); c_ = mix(vec3(dot(c_, vec3(.3, .59, .11))), c_, .90)*1.38; diffuseColor.rgb = vRn.w < -.5 ? vColor.rgb : mix(p_, c_*mix(.62, 1., smoothstep(-1., -.1, n_.y)), clamp(vRn.w, 0., 1.)); }`,
        light: '{ float rim_ = pow(1.-abs(dot(geometryNormal, geometryViewDir)), 3.); reflectedLight.indirectDiffuse += diffuseColor.rgb*ambient(inverseTransformDirection(geometryNormal, viewMatrix))*rim_*.6; }' }
      const mesh = new THREE.SkinnedMesh(geo, patch(dull({ vertexColors: true }), coat || { key: 'body' + (o.fur ? 'fur' : o.cloth ? 'skin' : o.key === 'person' ? 'person' : ''), vertexHead: 'varying vec3 vR;', vertex: 'vR = position;', head: 'varying vec3 vR;',
        // Fur is streaked along the body and catches light at its edge. Sleeves are woven, and skin is a little warmer in shade.
        color: o.fur ? 'float f_ = texture2D(uNoise, vR.zy*vec2(2.6, 9.)+vR.x*4.).g, f2_ = texture2D(uNoise, vR.zy*vec2(9., 31.)+vR.x*13.).b; diffuseColor.rgb *= mix(.80, 1.16, f_)*mix(.78, 1.20, f2_);' :
          o.cloth ? 'float cl_ = step(vColor.r, vColor.g*1.02); vec2 w_ = sin(vec2(vR.x*.7+vR.y*.7, vR.z)*1900.); float fade_ = exp(-length(vW-cameraPosition)*1.6); diffuseColor.rgb *= mix(mix(.93, 1.06, texture2D(uNoise, vR.xz*9.+vR.y*5.).g), mix(.72, 1.22, texture2D(uNoise, vR.xz*3.1+vR.y*2.).g)*(1.+.16*w_.x*w_.y*fade_), cl_);' :
            o.key === 'person' ? 'diffuseColor.rgb *= mix(.88, 1.10, texture2D(uNoise, vR.xy*1.4).g*.5+texture2D(uNoise, vR.zy*1.4+.4).g*.5);' :
            'diffuseColor.rgb *= mix(.80, 1.14, texture2D(uNoise, vR.xy*2.1+vR.z*1.7).g);',
        light: `{ float rim_ = pow(1.-abs(dot(geometryNormal, geometryViewDir)), 3.); reflectedLight.indirectDiffuse += diffuseColor.rgb*ambient(inverseTransformDirection(geometryNormal, viewMatrix))*rim_*${o.fur ? '.75' : '.30'}; ${o.cloth ? 'reflectedLight.indirectDiffuse *= mix(vec3(1.12, .98, .94), vec3(1.), cl_);' : ''} }` }))
      const object = new THREE.Group(); mesh.add(list[0]); object.add(mesh); object.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.frustumCulled = false; mesh.receiveShadow = true
      return { object, mesh, bones, rest }
    }
  }
  return out
}

const { damp, clamp, smoothstep, lerp } = THREE.MathUtils
// Four-legged poses. Angles are in radians, `drop` lowers the body, `fore` and `hind` say how far the feet move back (metres, for a body of the usual size).
// The legs themselves are never posed: they always bend to wherever the feet are standing. `ref` is the shoulder height the numbers were made for.
export const POSES = {
  dog: { ref: .369, stand: {}, sit: { drop: .125, body: .58, chest: .14, neck: -.30, head: -.34, fore: .060, hind: -.095, hindW: .045, out: .38, tail: -.95, tail2: -.55 }, lie: { drop: .236, body: .02, chest: .04, neck: .06, head: -.10, fore: -.25, foreW: .012, hind: -.10, hindW: .055, out: .62, tail: -.55, tail2: -.55, curl: .4 }, nap: { drop: .238, body: .02, chest: .02, neck: -.62, head: .34, fore: -.25, foreW: .012, hind: -.10, hindW: .055, out: .70, tail: -.50, tail2: -.30, curl: .8 }, sniff: { drop: .04, body: -.13, neck: -.90, head: -.30 }, eat: { drop: .05, body: -.15, neck: -1.00, head: -.30 } },
  cat: { ref: .164, stand: {}, sit: { drop: .062, body: .38, chest: .16, neck: -.16, head: -.34, fore: .022, hind: -.108, hindW: .012, out: .45, tail: .10, tail2: -.50, tail3: -.20, curl: .85 }, lie: { drop: .082, body: .02, chest: .02, neck: -.04, head: -.02, fore: -.045, hind: -.115, hindW: .012, out: .50, tail: .42, tail2: -.55, tail3: -.1, curl: .9 },
    nap: { drop: .084, body: .02, chest: .0, neck: -.42, head: .26, fore: -.045, hind: -.115, hindW: .012, out: .50, tail: .42, tail2: -.55, tail3: -.1, curl: 1.25 }, sniff: { drop: .018, body: -.10, neck: -.70, head: -.15 }, eat: { drop: .034, body: -.16, neck: -.86, head: -.22 }, creep: { drop: .046, body: -.03, neck: -.40, head: .36, tail: .10 }, wary: { drop: .022, body: .02, neck: -.10, head: .06, tail: .16, tail2: -.1 }, up: {} },
  otter: { ref: .129, stand: { chest: .0 }, sit: { drop: .012, body: .42, chest: .10, neck: -.12, head: -.42, hind: -.05, tail: -.36, tail2: -.10 }, lie: { drop: .062, body: .0, neck: -.20, head: .10, fore: -.05, hind: .02, tail: .10, tail2: -.04 }, tall: { drop: -.050, body: 1.16, chest: .14, neck: -.46, head: -.80, hind: -.085, tail: -.86, tail2: -.62, tail3: -.12 }, eat: { drop: .004, body: .52, chest: .06, neck: -.52, head: -.58, hind: -.05, tail: -.44, tail2: -.14 },
    sleep: { drop: .058, body: 0, chest: .02, neck: -.22, head: .02, fore: .03, hind: -.05, tail: .06, tail2: -.02, coil: .62, curl: .80 }, float: { body: .10, neck: .10, head: -.12, tail: -.16, tail2: -.10 }, dive: { body: -.62, neck: -.10, head: .05 }, back: { neck: -.45, head: -.30 } }
}
const LEGS = [{ up: 'hindL', low: 'hockL', end: 'toeL', way: 1, slide: .30, phase: [0, 0, 0] }, { up: 'foreL', low: 'shinL', end: 'pawL', way: -1, slide: .55, phase: [.25, .5, .56], fore: true }, { up: 'hindR', low: 'hockR', end: 'toeR', way: 1, slide: .30, phase: [.5, .5, .12] }, { up: 'foreR', low: 'shinR', end: 'pawR', way: -1, slide: .55, phase: [.75, 1, .70], fore: true }]
export function createPet(make, kind) {
  const c = make({ key: kind, fur: true }), b = c.bones, big = kind === 'dog', slim = kind === 'otter', now = {}, P = POSES[kind], skin = createSkin(c), hipAt = ['foreL'].map(() => { let y = 0; for (let j = b.foreL; j && c.rest[j.name]; j = j.parent) y += c.rest[j.name].y; return y })[0], size = Math.max(.05, hipAt), fit = size / P.ref
  const legs = createLegs(c, LEGS, { size, lift: big ? .20 : slim ? .34 : .24, ...(slim ? { reach: 1.5, quick: [.35, .6], run: [.8, 1.1] } : {}) })
  let clock = Math.random() * 9, blink = 3, shut = 0, pant = 0, lean = 0, push = 0, stride = 0, bend = 0, turn = 0, dip = 0, roll = 0, surge = 0, was = 0, held = 'stand', since = 1, ears = 0, spun = 0, tapped = 0
  return { ...c, kind, skin, legs, size, pose: 'stand', wag: 0, look: 0, nod: 0, hop: 0, bliss: 0, open: 0, lean: 0, press: 0, ears: 0, tailUp: 0, shut: 0,
    // For the otter: `free` lets go of the ground with the front or back legs, `spin` turns the body over, `wave` is a swimming beat.
    tap: 0, free: { fore: 0, hind: 0, foreAt: [0, 0, 0], hindAt: [0, 0, 0] }, spin: 0, wave: 0, float: 0,
    get steps() { return legs.cycle },
    // `s` comes from whoever moves the animal: where it is, which way it faces, how fast it goes, and a way to ask for the ground.
    update(dt, s) {
      clock += dt; since += dt
      // A pose is held for a moment, so the animal never flickers between two of them.
      const asked = this.up && ['sit', 'lie', 'nap'].includes(this.pose) ? 'stand' : this.pose, wish = s.speed > .10 && !['creep', 'wary', 'up', 'float', 'dive', 'back'].includes(asked) ? 'stand' : asked; if (wish !== held && (since > .55 || wish === 'stand' && s.speed > .10)) { held = wish; since = 0 }
      const p = P[held] || {}, v = (k, r = 4.2) => (now[k] = damp(now[k] || 0, p[k] || 0, r, dt)), breath = Math.sin(clock * (1.7 + Math.min(1, s.speed) * 2.4))
      const fore = v('fore') * fit, hind = v('hind') * fit, foreW = v('foreW') * fit, hindW = v('hindW') * fit, out = v('out'), toe = v('toe'), g = this.float > .9 ? { u: 0, cycle: 0, trot: 0, gallop: 0 } : legs.step(dt, { ...s, settle: !!p.out && since > .5, feet: i => [(LEGS[i].fore ? foreW : hindW) * (LEGS[i].up.endsWith('L') ? 1 : -1), LEGS[i].fore ? fore : hind] })
      stride = damp(stride, Math.min(s.speed / (size * 2.4), 1), 6, dt); surge = damp(surge, clamp((s.speed - was) / Math.max(dt, .001) * .045, -.09, .09), 7, dt); was = s.speed; bend = damp(bend, clamp(s.rate * .11, -.30, .30), 6, dt)
      // Two small rises in every stride at a walk or trot, one long rock when running.
      const ph = g.cycle * 6.2832, rock = Math.sin(ph + .6) * g.gallop, bob = (Math.sin(ph * 2 + .8) * (1 - g.gallop) * .030 + Math.sin(ph) * .085 * g.gallop) * size * stride; this.hop = Math.max(0, this.hop - dt)
      const drop = v('drop') * fit + (g.gallop * .12 + clamp(stride * 1.4, 0, 1) * .075) * size, pitch = v('body') + s.tilt - surge + rock * .10
      b.body.position.set(c.rest.body.x, c.rest.body.y - drop + breath * .006 * size + bob, c.rest.body.z); b.body.rotation.set(pitch, -bend * .35, Math.sin(ph) * .035 * stride * (1 - g.gallop) - bend * .25)
      const coil = v('coil', 2), beat = Math.sin(clock * (5 + this.wave * 3)) * this.wave; spun = damp(spun, this.spin, 5, dt); if (Math.abs(spun) > .001) { b.body.rotation.z += spun; b.body.position.y -= (1 - Math.cos(spun)) * .5 * (c.rest.body.y - size * .74 - drop) }
      if (slim && g.gallop > .01) b.body.rotation.x += Math.sin(ph) * .16 * g.gallop
      b.chest.rotation.set(v('chest') + breath * .010 - rock * (slim ? .42 : .16) - beat * .05, bend * .9 + coil, 0)
      // The head turns no faster than a neck can, and it stays level while the body moves under it.
      turn = damp(turn, clamp(this.look, -1.25, 1.25), 3.4, dt); dip = damp(dip, this.nod, 3.6, dt); lean = damp(lean, this.lean, 4, dt); push = damp(push, this.press, 9, dt); roll = damp(roll, held === 'sit' && !this.bliss ? Math.sin(clock * .33) * .14 : 0, 3, dt)
      const steady = -(b.body.rotation.x - v('body')) * .8 - b.chest.rotation.x * .5; b.neck.rotation.set(v('neck') + dip * .4 + steady * .5 + Math.sin(ph * 2) * .022 * stride - push * .05, turn * .5 + bend * .5 + coil * .8, lean * .4); b.head.rotation.set(v('head') + dip * .6 + steady * .4 + Math.sin(clock * .7) * .025 + push * .05, turn * .5 + coil * .7, roll + lean)
      // Eyelids, a panting jaw, and ears that show what it thinks.
      blink -= dt; if (blink < -.14) blink = 2 + Math.random() * 5; shut = damp(shut, Math.max(blink < 0 ? 1 : 0, this.bliss * .66, this.shut), blink < 0 ? 40 : 7, dt); for (const l of [b.lidL, b.lidR]) if (l) { shut < .06 ? l.scale.setScalar(.02) : l.scale.set(1, .38 + .62 * shut, 1); l.position.y = c.rest[l.name].y + .0085 * fit * (1 - shut) }
      pant = damp(pant, this.open, 5, dt); if (b.jaw) b.jaw.rotation.x = big ? .24 - pant * (.26 + Math.sin(clock * 17) * .05) : -pant * .30; ears = damp(ears, Math.max(this.bliss * .8, this.ears), 6, dt)
      const flick = Math.sin(clock * .9) > .985 ? Math.sin(clock * 40) * .25 : 0, flop = big ? Math.sin(ph * 2 + 1) * .10 * stride : 0; b.earL.rotation.set(0, 0, flick - ears * (big ? .34 : .75) + flop); b.earR.rotation.set(0, 0, -flick * .6 + ears * (big ? .34 : .75) + flop)
      const sway = big ? this.wag * Math.sin(clock * 14) * .72 + (1 - this.wag) * Math.sin(clock * 1.4) * .14 : Math.sin(clock * (.9 + this.wag * 2)) * (.12 + this.wag * .22), raise = damp(now.raise || 0, big ? this.wag * (held === 'stand' ? .62 : .12) : this.tailUp, 3, dt), curl = v('curl', 2.6); now.raise = raise
      b.tail.rotation.set(v('tail', 3) - raise * (big ? 1.7 : 1.25) - (big ? stride * .22 : 0) + beat * .30, sway * (slim ? .25 : .8) + curl * .35 - bend, 0); b.tail2.rotation.set(v('tail2', 3) + raise * (big ? -.45 : -.30) + Math.sin(clock * 1.1) * (slim ? .02 : .08) + Math.sin(clock * (5 + this.wave * 3) - 1.1) * this.wave * .34, sway * (slim ? .3 : .7) + curl, 0); if (b.tail3) b.tail3.rotation.set(v('tail3', 3) + raise * .30 + Math.sin(clock * .8 + 1) * (slim ? .02 : .12) + Math.sin(clock * (5 + this.wave * 3) - 2.2) * this.wave * .40, sway * (slim ? .3 : .8) + curl, 0)
      c.object.updateMatrixWorld(true); if (this.free.fore < 1 || this.free.hind < 1) legs.reach(f => b.body.rotation.x + (f.fore ? b.chest.rotation.x : toe), .9, f => f.fore ? 0 : out)
      for (const f of legs.list) { const k = f.fore ? this.free.fore : this.free.hind; if (!k) continue; const at = f.fore ? this.free.foreAt : this.free.hindAt, s = f.up.endsWith('L') ? 1 : -1, kick = Math.sin(clock * 9 + (s > 0 ? 0 : 3.14)) * this.wave * .5; for (const [j, a] of [[b[f.up], at[0] + kick], [b[f.low], at[1]], [b[f.end], at[2] - kick * .5]]) j.rotation.x = lerp(j.rotation.x, a, k); b[f.up].rotation.z = lerp(b[f.up].rotation.z, s * (at[3] || 0), k) }
      tapped = damp(tapped, this.tap, 16, dt); if (tapped > .01) { b.foreR.rotation.x = lerp(b.foreR.rotation.x, 1.25, tapped); b.shinR.rotation.x = lerp(b.shinR.rotation.x, -.35, tapped); b.pawR.rotation.set(-.5 * tapped, 0, 0) }
      c.sync?.()
    } }
}

// The visitor's own body, seen when looking down, and in shadows and reflections.
export function createPerson(make) {
  const c = make({ key: 'person' }), b = c.bones; let cycle = 0, stride = 0, clock = 0, tuck = 0, low = 0; const foot = new THREE.Vector3(), at = {}; c.object.visible = false
  for (const s of ['L', 'R']) { const p = new THREE.Vector3(); for (let j = b[`foot${s}`]; j && c.rest[j.name]; j = j.parent) p.add(c.rest[j.name]); at[s] = p }
  // The head is folded away while the eyes look out of it, and put back for shadows and reflections. So is the arm that is reaching for something, because the reaching arm is drawn by itself.
  return { ...c, hands: false, reaching: false, whole(v) {
    b.neck.scale.setScalar(v ? 1 : .001); b.neck.position.set(c.rest.neck.x, c.rest.neck.y - (v ? 0 : .17), c.rest.neck.z + (v ? 0 : .03)); const m = v || !this.hands ? 1 : .001; b.mitL?.scale.setScalar(m); b.mitR?.scale.setScalar(m); b.armL.scale.setScalar(v || !this.reaching ? 1 : .001); c.sync?.()
  }, shoulder(out) { return b.armL.getWorldPosition(out) }, rest3(out) { return (b.mitL || b.handL).getWorldPosition(out) },
  // `down` is how far the eyes are below standing height.
  update(dt, speed, air, down = 0, turn = speed * dt * .66) {
    b.armL.scale.setScalar(1); clock += dt; cycle += turn; stride = damp(stride, Math.min(speed / 2.1, 1.55), 8, dt); tuck = damp(tuck, air ? 1 : 0, 9, dt); low = down
    const s = Math.sin(cycle * 6.283), k = Math.cos(cycle * 6.283), fold = smoothstep(down, .04, .34)
    b.hips.position.y = c.rest.hips.y - down - .018 * stride + Math.abs(k) * .022 * stride + Math.sin(clock * 1.5) * .002; b.hips.rotation.y = s * .07 * stride; b.spine.rotation.x = -.05 * stride - tuck * .10; b.chest.rotation.y = -s * .13 * stride
    for (const [side, d] of [['L', 1], ['R', -1]]) {
      const lift = Math.max(0, d * k)
      b[`leg${side}`].rotation.set(d * s * .52 * stride + tuck * .55, 0, 0); b[`knee${side}`].rotation.x = -lift * .95 * stride - .06 * stride - tuck * 1.0; b[`foot${side}`].rotation.x = -d * s * .20 * stride
      b[`arm${side}`].rotation.x = -d * s * .44 * stride + tuck * .3 + fold * .06; b[`arm${side}`].rotation.z = d * -.02; b[`hand${side}`].rotation.x = .18 + .24 * stride + fold * .22
    }
    // Kneeling or crouching: the feet stay on the ground and the knees fold.
    if (fold > .001) { c.object.updateMatrixWorld(true); for (const [side, d] of [['L', 1], ['R', -1]]) { const p = at[side]; foot.set(p.x * 1.15, p.y + (d > 0 ? .0 : .03) * fold, p.z + (d > 0 ? .02 : .16) * fold + d * s * .22 * stride).applyMatrix4(c.object.matrixWorld); const a = bendTo(b[`leg${side}`], b[`knee${side}`], b[`foot${side}`], foot, 1, fold); b[`foot${side}`].rotation.x = lerp(b[`foot${side}`].rotation.x, -a, fold) } }
    c.sync?.()
  } }
}
