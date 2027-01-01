import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { patch } from './shared.js'

// The walking survey robot. `crouch` folds the legs, `gaze` turns the head: [sideways, down].
export function createRobot() {
  const mat = (color, roughness, extra = {}) => patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(...color), roughness, ...extra }))
  const shell = mat([.60, .58, .52], .5), dark = mat([.035, .037, .036], .5), orange = mat([.72, .20, .03], .55)
  const lamp = mat([.1, .05, .02], .5, { emissive: new THREE.Color(1, .36, .06), emissiveIntensity: 2.2 })
  const object = new THREE.Group(), body = new THREE.Group()
  object.add(body)
  const add = (geo, m, x, y, z, parent = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.receiveShadow = true; parent.add(o); return o }
  const box = (w, h, d, r = .03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) * .48))
  add(box(.44, .26, .72, .07), shell, 0, .74, 0); add(box(.36, .10, .62), dark, 0, .60, 0); add(box(.30, .15, .03, .01), dark, 0, .75, .355)
  add(box(.26, .05, .44, .015), dark, 0, .885, .02); add(box(.16, .15, .24), orange, .12, .98, .12)
  for (const x of [-.1, 0, .1]) add(box(.05, .016, .01, .003), lamp, x, .79, .373)
  add(new THREE.CylinderGeometry(.005, .006, .62, 6), dark, -.13, 1.2, .2)
  const head = new THREE.Group(); head.position.set(0, 1.13, -.22); body.add(head)
  add(box(.07, .24, .07), dark, 0, -.11, .02, head); add(box(.27, .15, .20, .05), shell, 0, .07, -.02, head)
  add(new THREE.CylinderGeometry(.07, .075, .10, 24), dark, 0, .20, 0, head); add(box(.16, .05, .02, .01), lamp, 0, .07, -.125, head)
  const thigh = new THREE.CapsuleGeometry(.042, .30, 4, 10), shin = new THREE.CapsuleGeometry(.026, .34, 4, 8)
  const legs = [[-1, -1, 0], [1, -1, .5], [-1, 1, .5], [1, 1, 0]].map(([sx, sz, phase]) => {
    const hip = new THREE.Group(); hip.position.set(sx * .25, .70, sz * .26); body.add(hip)
    const disc = add(new THREE.CylinderGeometry(.088, .088, .11, 24), dark, 0, 0, 0, hip); disc.rotation.z = Math.PI / 2
    add(thigh, shell, sx * .055, -.17, 0, hip)
    const knee = new THREE.Group(); knee.position.set(sx * .055, -.36, 0); hip.add(knee)
    add(new THREE.SphereGeometry(.045, 14, 10), dark, 0, 0, 0, knee); add(shin, dark, 0, -.18, 0, knee); add(new THREE.SphereGeometry(.036, 12, 8), dark, 0, -.36, 0, knee)
    return { hip, knee, phase }
  })
  const blob = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; void main(){ gl_FragColor = vec4(.03, .02, .03, .42*pow(max(1.-length(v), 0.), 1.7)); }'
  }))
  blob.rotation.x = -Math.PI / 2; blob.scale.set(.48, .72, 1); blob.position.y = .03; blob.userData.noShadow = true; object.add(blob)
  object.scale.setScalar(.85)
  // An adjustable lens, and salt dried on the feet.
  const lens = add(new THREE.CylinderGeometry(.030, .034, .07, 18), dark, .06, .09, -.15, head); lens.rotation.x = Math.PI / 2; add(new THREE.CylinderGeometry(.022, .022, .004, 18), lamp, .06, .09, -.187, head).rotation.x = Math.PI / 2
  const salt = mat([.42, .40, .36], .95); for (const l of legs) add(new THREE.CylinderGeometry(.031, .034, .10, 8), salt, 0, -.30, 0, l.knee)
  // Every rigid part becomes one mesh, with its colours painted onto the corners. That is twelve pieces to draw instead of forty-six.
  const skin = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .52 }), { key: 'robot', color: 'diffuseColor.rgb *= mix(.78, 1.12, texture2D(uNoise, vW.xy*1.9+vW.z*1.3).g);' })
  const glow = patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .36, .06) }), { key: 'robotlamp' })
  for (const g of [body, head, ...legs.flatMap(l => [l.hip, l.knee])]) {
    const own = g.children.filter(o => o.isMesh); g.remove(...own)
    for (const [lit, list] of [[false, own.filter(o => o.material !== lamp)], [true, own.filter(o => o.material === lamp)]]) {
      if (!list.length) continue
      const geo = mergeGeometries(list.map(o => { o.updateMatrix(); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix), n = q.attributes.position.count, c = o.material.color, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q }))
      const m = new THREE.Mesh(geo, lit ? glow : skin); m.receiveShadow = true; if (lit) m.userData.lamp = true; g.add(m)
    }
  }
  let cycle = 0, stride = 0, clock = 0, tuck = 0, gx = 0, gy = 0, roll = 0, bow = 0, paw = 0, beat = 0
  const warm = new THREE.Color(1, .36, .06), kind = new THREE.Color(.55, 1, .62), D = THREE.MathUtils.damp
  return {
    object, head, crouch: 0, foot: v => legs[0].knee.localToWorld(v.set(0, -.36, 0)), gaze: null, roll: 0, bow: 0, paw: 0, cheer: 0, press: 0,
    update(dt, speed) {
      tuck = D(tuck, this.crouch, 2.6, dt); roll = D(roll, this.roll, 6, dt); bow = D(bow, this.bow, 5, dt); paw = D(paw, this.paw, 5, dt); beat = D(beat, this.cheer, 4, dt)
      clock += dt; cycle += speed * dt * .95; stride = D(stride, Math.min(speed / 1.6, 1), 8, dt)
      legs.forEach((l, i) => {
        const a = (cycle + l.phase) * Math.PI * 2, swing = Math.sin(a) * .42 * stride, lift = Math.max(0, Math.cos(a)) * .55 * stride, front = i < 2 ? bow : -bow * .25, give = i === 0 ? paw : 0
        l.hip.rotation.x = -.42 - swing - lift * .35 - tuck * .45 - front * .55 + give * 1.87; l.knee.rotation.x = .86 + lift + tuck * .75 + front * .95 - give * .96
      })
      body.position.y = .012 - tuck * .20 - bow * .10 + Math.abs(Math.sin(cycle * Math.PI * 2)) * .018 * stride + Math.sin(clock * 1.3) * .004 - this.press * .02
      body.rotation.x = -bow * .24 + paw * .05; body.rotation.y = Math.sin(clock * 13) * .045 * beat; body.rotation.z = paw * .07 + Math.sin(clock * 13) * .02 * beat
      const g = this.gaze || [Math.sin(clock * .31) * .45 * (1 - stride), Math.sin(clock * .23) * .08]; gx = D(gx, g[0], 4, dt); gy = D(gy, g[1], 4, dt); head.rotation.set(gy - this.press * .10 + bow * .24, gx, roll + Math.sin(clock * 6.5) * .05 * beat)
      // The lamps breathe amber at work and turn soft green for a moment when it is pleased.
      glow.color.copy(warm).lerp(kind, Math.min(1, beat)).multiplyScalar(1.15 * (.86 + .14 * Math.sin(clock * (2 + beat * 8))))
    }
  }
}
