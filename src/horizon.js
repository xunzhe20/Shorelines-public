import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { patch, dull } from './shared.js'

// What is left of a coastal city, far beyond the walkable shore: a broken viaduct and cut-off towers in the haze, and in front of them buildings that leaned over and went half under.
export function createHorizon() {
  
  let seed = 11; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647 }
  const parts = []
  // A column thickened by years of growth, ragged at the top.
  const crust = (x, z, h, r, lean = 0) => {
    const g = new THREE.CylinderGeometry(r * .8, r * 1.25, h, 9, 11), p = g.getAttribute('position'), s = rnd(0, 99)
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / h + .5, a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .30 * Math.sin(a * 3 + s + t * 5) * Math.sin(t * 17 + s) + .24 * Math.sin(t * 31 + a * 2 + s) + .5 * Math.exp(-t * 7)
      const top = t > .98 ? Math.sin(a * 4 + s) * r * .9 : 0
      p.setXYZ(i, p.getX(i) * k + lean * t * h, p.getY(i) + h / 2 - 1 + top, p.getZ(i) * k)
    }
    parts.push(g.translate(x, 0, z))
  }
  const slab = (x, y, z, w, h, d, ry = 0, rz = 0) => parts.push(new THREE.BoxGeometry(w, h, d, 6, 1, 1).rotateZ(rz).rotateY(ry).translate(x, y, z))
  // The viaduct walks away to the north-east. Some spans have fallen.
  const a = new THREE.Vector3(24, 0, -168), b = new THREE.Vector3(118, 0, -392), n = 12, dir = b.clone().sub(a), len = dir.length() / n, ry = Math.atan2(-dir.z, dir.x)
  for (let i = 0; i <= n; i++) {
    const p = a.clone().addScaledVector(dir, i / n), gone = i === 4 || i === 9
    crust(p.x, p.z, gone ? rnd(3, 6) : 13 + rnd(-.6, .6), 1.25 * rnd(.85, 1.2), gone ? .12 : 0)
    if (!gone) slab(p.x, 12.6, p.z, 3.4, 1.1, 6.6, ry)
    if (i < n) {
      const m = a.clone().addScaledVector(dir, (i + .5) / n)
      if (i === 3) slab(m.x - 1, 7.6, m.z + 1, len * .95, 1.0, 5.4, ry, -.52)
      else if (i === 8) slab(m.x, 13.4, m.z, len * .42, 1.0, 5.4, ry, .05)
      else if (i !== 4 && i !== 9) slab(m.x, 13.6, m.z, len * 1.02, 1.0, 5.4, ry)
    }
  }
  // A cluster of tower stumps further out, and lone piers nearer in.
  for (const [x, z, h, r] of [[164, -430, 34, 6], [178, -446, 21, 5], [150, -452, 15, 5.5], [196, -470, 27, 4.5]]) { crust(x, z, h, r); for (let i = 0; i < 4; i++) crust(x + rnd(-r, r) * 1.2, z + rnd(-r, r), h * rnd(.35, .85), r * .4) }
  for (const [x, z, h] of [[58, -150, 5.5], [64, -158, 3.2], [49, -146, 2.4]]) crust(x, z, h, .9, rnd(-.1, .1))
  // Nearer, and older: buildings that went down where they stood. Each is made upright, then leaned over and let into the sea.
  // `turn` is counted from facing the ruin, so a lean to the side always shows as one.
  const sunk = (x, z, turn, leanX, leanZ, down, make) => { const from = parts.length; make(); const m = new THREE.Matrix4().makeTranslation(x, -down, z).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(x - 14, z + 4) + turn)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(leanX, 0, leanZ))); for (let i = from; i < parts.length; i++) parts[i].applyMatrix4(m) }
  // A block whose faces have been eaten into. Corners that touch move together, so it stays closed.
  const worn = (x, y, z, w, h, d, k = .16, seg = 3) => {
    const n = s => Math.max(1, Math.min(7, Math.round(s / seg))), g = new THREE.BoxGeometry(w, h, d, n(w), n(h), n(d)), p = g.getAttribute('position'); g.translate(x, y, z)
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), f = (q, r) => Math.sin(a * q + b * 1.3 + r) * Math.sin(c * q * 1.1 + b * .7 - r) * k; p.setXYZ(i, a + f(1.7, 1), b + f(1.3, 4), c + f(1.9, 2)) }
    parts.push(g)
  }
  const arch = (x, y, z, r, t, a0, a1, d) => { const n = Math.max(3, Math.round((a1 - a0) * r / 1.9)); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + .5) / n, l = (a1 - a0) * r / n * 1.12, g = new THREE.BoxGeometry(l, t * rnd(.86, 1.16), d * rnd(.92, 1.06), 1, 1, 1).rotateZ(a + Math.PI / 2).translate(x + Math.cos(a) * r, y + Math.sin(a) * r, z); parts.push(g) } }
  // A frame of floors and posts, bitten off along one side. `keep` says how much of each floor is left.
  const frame = (w, d, floors, storey, keep, wall) => {
    for (let f = 0; f <= floors; f++) { const k = keep(f), y = f * storey; if (k <= .08) continue; worn(-w / 2 * (1 - k), y, 0, w * k, .62, d, .20); if (f < floors) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const px = -w / 2 + .7 + i * (w - 1.4) / 3; if (px > -w / 2 + w * keep(f + 1) + .4) { if (px < -w / 2 + w * k) worn(px, y + storey * rnd(.12, .3), s * (d / 2 - .7), .7, storey * rnd(.3, .6), .7, .10); continue } worn(px, y + storey / 2, s * (d / 2 - .7), .72, storey, .72, .10) } }
    if (wall) { const top = floors * storey; worn(-w / 2 + .5, top * .5, 0, .7, top * rnd(.9, 1.02), d * .55, .22); for (let i = 0; i < 5; i++) if (rnd() > .3) worn(rnd(-w / 2, 0), rnd(.3, .8) * top, (i % 2 ? 1 : -1) * (d / 2 - .1), rnd(1.4, 3), storey * .8, .35, .12) }
  }
  // The leaning tower, its lower floors under water.
  sunk(70, -122, .42, .04, -.29, 6.5, () => { frame(11, 9, 7, 4.1, f => [1, 1, 1, .92, .84, .74, .50, .22][f], true); worn(-3.6, 30, 0, 1.0, 5, 1.0, .1); worn(-4.6, 29.6, 2.2, .7, 3, .7, .1) })
  // A row of arches walking down into deeper water, each lower and further over than the last.
  for (let i = 0; i < 6; i++) sunk(34 + i * 10.5, -92 + i * 1.6 + i * i * .7, -.40 + rnd(-.05, .05), rnd(-.05, .05), -.03 - i * .052, .6 + i * 1.75, () => { if (i !== 3) arch(0, 6.2, 0, 4.7, 1.25, i === 5 ? 1.3 : 0, Math.PI, 2.1); for (const s of [-1, 1]) if (!(i === 5 && s > 0)) worn(s * 4.75, 1.4, 0, 1.6, i === 3 ? 6 : 10, 2.2, .20); if (i !== 3 && i < 5) worn(0, 11.9, 0, 11.2, .8, 2.5, .16) })
  sunk(214, -84, .5, .03, .20, 6, () => frame(15, 12, 7, 5, f => [1, 1, 1, .9, .9, .62, .4, .2][f], true)); sunk(262, -96, .3, -.04, -.10, 5, () => frame(12, 12, 10, 5, f => f < 7 ? 1 : 1 - (f - 6) * .22, true))
  for (const [x, z, h, r, l] of [[44, -70, 2.6, .8, .16], [66, -98, 3.6, 1.0, -.22], [88, -72, 2.2, .9, .3], [104, -66, 3.8, 1.1, -.12], [128, -30, 4.6, 1.2, .2], [120, -12, 2.4, 1.0, -.3], [164, 14, 5.2, 1.5, .18], [168, 52, 3.4, 1.3, -.2], [60, -140, 4.4, 1.1, .2], [134, -122, 6, 1.6, -.16]]) crust(x, z, h, r, l)
  const geo = mergeGeometries(parts.map(g => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g })); geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo, patch(dull(), {
    key: 'horizon', color: `float n_ = texture2D(uNoise, vec2(vW.x+vW.z, vW.y*2.)*.045).g; diffuseColor.rgb = mix(vec3(.075, .072, .066), vec3(.27, .255, .215), smoothstep(.3, .7, n_)); diffuseColor.rgb = mix(vec3(.05, .06, .035), diffuseColor.rgb, smoothstep(.2, 2.6, vW.y));`,
    // More moisture between here and the city than over the beach.
    light: 'reflectedLight.indirectSpecular *= .3;'
  }))
  const m = mesh.material, build = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => { build(s, r); s.fragmentShader = s.fragmentShader.replace('outgoingLight = addFog(outgoingLight, vW);', 'vec3 far_ = normalize(vW-cameraPosition); outgoingLight = mix(addFog(outgoingLight, vW), skyColor(normalize(vec3(far_.x, max(far_.y, .01), far_.z)))*.93, mix(.58, .82, smoothstep(70., 330., length(vW-cameraPosition))));') }
  // Once in a while a low vessel passes behind the broken span.
  const hull = [new THREE.BoxGeometry(17, 1.7, 3).translate(0, .6, 0), new THREE.BoxGeometry(3.2, 2.6, 2.4).translate(-5.6, 2.6, 0), new THREE.BoxGeometry(.25, 3.4, .25).translate(-5.4, 5.2, 0), new THREE.BoxGeometry(6, .9, 2.4).translate(2.6, 1.8, 0)].map(g => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g })
  const ship = new THREE.Mesh(mergeGeometries(hull), m); ship.visible = false; mesh.add(ship); let t = 50, k = 2
  mesh.userData.update = dt => { t -= dt; if (k > 1 && t < 0) { k = 0; t = 190 } if (k <= 1) { k += dt / 120; ship.visible = k <= 1; ship.position.set(-40 + 250 * k, -.2, -330 + 40 * k); ship.rotation.y = -.16 } }
  return mesh
}
