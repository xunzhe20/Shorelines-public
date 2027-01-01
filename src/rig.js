import * as THREE from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { patch } from './shared.js'
import { NAMES } from './actors.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), { damp, clamp, smoothstep, lerp } = THREE.MathUtils
const plain = s => s.toLowerCase().replace(/^(mixamorig|def|bip\d*|armature)[:_\-. ]*/, '').replace(/[^a-z0-9]/g, '')

// ---------------------------------------------------------------------------------------------
// A body from a .glb file, driven by the same poses as the built-in ones. Our poses turn a set of plain, upright joints;
// after every step their turns are passed on to the real bones, whatever way those happen to point in the file.
export function fromFile(gltf, spec, like, kind) {
  return () => {
    const object = new THREE.Group(), fit = new THREE.Group(), model = clone(gltf.scene), drive = new THREE.Group(); fit.add(model); object.add(fit, drive); fit.rotation.y = THREE.MathUtils.degToRad(spec.turn || 0)
    object.updateMatrixWorld(true); const meshes = [], joints = []; model.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); if (o.isBone) joints.push(o) })
    if (!meshes.length) throw new Error(`${spec.file} has no mesh with bones`)
    if (spec.height) { const box = new THREE.Box3().setFromObject(model, true); fit.scale.setScalar(spec.height / Math.max(.001, box.max.y - box.min.y)); object.updateMatrixWorld(true) }
    const seen = new Map(joints.map(j => [plain(j.name), j])), exact = new Map(joints.map(j => [j.name, j])), taken = new Set(), find = n => { const own = spec.bones?.[n]; if (own) return exact.get(own) || seen.get(plain(own)); for (const k of [plain(n), ...(NAMES[n] || [])]) { const j = seen.get(k); if (j && !taken.has(j)) return j } }
    const bones = {}, rest = {}, links = [], base = {}, tmp = V()
    // Joints the file does not have stay where the built-in body has them, in proportion.
    const names = Object.keys(like.bones), found = {}; for (const n of names) { const j = find(n); if (j) { found[n] = j; taken.add(j) } }
    const need = kind === 'arm' ? ['upper', 'arm', 'palm'] : kind === 'person' ? ['hips'] : ['body', 'head']; for (const n of need) if (!found[n]) console.warn(`${spec.file}: no joint found for "${n}". Name it in actors.js. Joints in the file: ${joints.map(j => j.name).join(', ')}`)
    const a = names[0], ratio = found[a] ? found[a].getWorldPosition(tmp).y / Math.max(.01, like.bones[a].getWorldPosition(V()).y || 1) : 1
    for (const n of names) {
      const d = new THREE.Object3D(), p = like.bones[n].parent?.isBone ? like.bones[n].parent.name : null, at = found[n] ? found[n].getWorldPosition(V()) : p ? base[p].clone().addScaledVector(like.rest[n], ratio || 1) : like.rest[n].clone()
      d.name = n; base[n] = at; (p ? bones[p] : drive).add(d); d.position.copy(at); if (p) d.position.sub(base[p]); bones[n] = d; rest[n] = d.position.clone()
    }
    const owner = new Map(Object.entries(found).map(([n, j]) => [j, n])), inv = Q(), top = object.getWorldQuaternion(Q()).invert()
    for (const j of joints) { const n = owner.get(j); if (!n) continue; let up = j.parent, m = null; while (up && up !== object) { if (owner.has(up)) { m = owner.get(up); break } up = up.parent } links.push({ n, j, m, R: top.clone().multiply(j.getWorldQuaternion(Q())), P: top.clone().multiply(j.parent.getWorldQuaternion(Q())), at: j.position.clone(), size: j.scale.clone() }) }
    const model3 = new THREE.Matrix3(), back = Q(), D = (n, out) => { out.identity(); for (let d = bones[n]; d && d !== drive; d = d.parent) out.premultiply(d.quaternion); return out }, q1 = Q(), q2 = Q(), move = V()
    const sync = () => {
      for (const l of links) {
        D(l.n, q1); q2.identity(); if (l.m) D(l.m, q2); l.j.quaternion.copy(q2.multiply(l.P).invert().multiply(q1).multiply(l.R)); l.j.scale.copy(l.size).multiply(bones[l.n].scale)
        // Only the first joint, and joints that were slid on purpose, change place.
        move.copy(bones[l.n].position).sub(rest[l.n]); if (move.lengthSq() > 1e-10) l.j.position.copy(l.at).add(move.applyQuaternion(back.copy(l.P).invert()).divideScalar(fit.scale.x)); else l.j.position.copy(l.at)
      }
    }
    for (const m of meshes) { m.frustumCulled = false; m.receiveShadow = true; m.material = patch(m.material.clone(), { key: `own_${kind}_${m.material.uuid}` }) }
    meshes.sort((p, q) => q.geometry.attributes.position.count - p.geometry.attributes.position.count)
    return { object, mesh: meshes[0], meshes, bones, rest, sync }
  }
}

// ---------------------------------------------------------------------------------------------
// Bends a limb of two parts so that its end arrives at `goal` (world). `way` is +1 for a knee and -1 for an elbow. Works from the limb's own lengths.
const inv = new THREE.Matrix4(), g = V(), u0 = V(), v0 = V(), slope = v => Math.atan2(-v.z, -v.y)
export function bendTo(up, low, end, goal, way, k = 1) {
  inv.copy(up.parent.matrixWorld).invert(); g.copy(goal).applyMatrix4(inv).sub(up.position); u0.copy(low.position); v0.copy(end.position)
  const a = Math.hypot(u0.y, u0.z), b = Math.hypot(v0.y, v0.z), side = u0.x + v0.x, roll = clamp(Math.atan2(g.x - side, Math.max(.02, Math.hypot(g.y, g.z))), -.5, .5), d = clamp(Math.hypot(g.y, g.z) / Math.cos(roll), Math.abs(a - b) + .004, (a + b) * .9985)
  const A = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), to = slope(g), hi = to + way * A, ky = -Math.cos(hi) * a, kz = -Math.sin(hi) * a, ey = -Math.cos(to) * d - ky, ez = -Math.sin(to) * d - kz, lo = Math.atan2(-ez, -ey)
  const near = x => Math.atan2(Math.sin(x), Math.cos(x)), h = near(hi - slope(u0)), l = near(lo - slope(v0)) - h
  up.rotation.set(lerp(up.rotation.x, h, k), 0, lerp(up.rotation.z, roll, k)); low.rotation.x = lerp(low.rotation.x, near(l), k)
  return up.rotation.x + low.rotation.x
}
// Swings a bent knee out to the side, round the line from hip to foot, so that folded legs lie beside the body and not inside it. The foot stays where and how it was.
const q0 = Q(), q1 = Q(), swing = Q(), line = V()
export function swingOut(up, low, end, turn) {
  line.copy(end.position).applyQuaternion(low.quaternion).add(low.position).applyQuaternion(up.quaternion).normalize(); swing.setFromAxisAngle(line, turn)
  q0.copy(up.quaternion).multiply(low.quaternion).multiply(end.quaternion); up.quaternion.premultiply(swing); q1.copy(up.quaternion).multiply(low.quaternion).invert(); end.quaternion.copy(q1.multiply(q0))
}

// ---------------------------------------------------------------------------------------------
// Feet that stay where they were put down. Each leg waits, planted, until its turn in the gait or until the body has moved too far from it, then steps.
// legs: [{ up, low, end, way, phase: [slow, quick, running] }]. `size` is the height of the hip or shoulder.
export function createLegs(c, legs, { size, reach = 1, stayed = .62, lift = .16, quick = [.55, .85], run = [1.35, 1.75] }) {
  const rootOf = n => { const p = V(); for (let b = c.bones[n], o = n; b && c.rest[o]; b = b.parent, o = b?.name) p.add(c.rest[o]); return p }
  const list = legs.map(l => { const p = V(); for (let b = c.bones[l.end], o = l.end; b && c.rest[o]; b = b.parent, o = b?.name) p.add(c.rest[o]); return { ...l, home: p, lean: p.z - rootOf(l.up).z, p: V(), from: V(), to: V(), t: 1, T: .2, ph: 0, set: false, wait: 0 } })
  const dir = V(), home = V(); let cycle = Math.random(), duty = stayed, freq = 1
  return {
    list, get cycle() { return cycle },
    // `s`: { x, z, y, yaw, vx, vz, speed, ground(x, z, y), feet(i) -> [dx, dz] }
    step(dt, s) {
      const u = s.speed / Math.sqrt(9.8 * size), going = s.speed > .07, sin = Math.sin(s.yaw), cos = Math.cos(s.yaw); duty = clamp(stayed + .04 - .17 * u, .36, .78); freq = s.speed / (size * (1.22 + 1.40 * u) * reach); if (going) cycle = (cycle + freq * dt) % 1
      const trot = smoothstep(u, ...quick), gallop = smoothstep(u, ...run); let up = 0; for (const f of list) if (f.t < 1) up++
      list.forEach((f, i) => {
        const [ox, oz] = s.feet?.(i) || [0, 0], hx = f.home.x + ox, hz = f.home.z + oz; home.set(s.x + hx * cos + hz * sin, 0, s.z - hx * sin + hz * cos)
        const at = lerp(lerp(f.phase[0], f.phase[1], trot), f.phase[2], gallop), was = f.ph; f.ph = (cycle + at) % 1
        if (!f.set) { f.set = true; f.p.copy(home).setY(s.ground(home.x, home.z, s.y)); f.t = 1 }
        const off = Math.hypot(f.p.x - home.x, f.p.z - home.z); f.wait -= dt
        if (f.t >= 1) {
          const due = going && f.ph >= duty && was < duty, far = off > size * (going ? .62 : s.settle ? .05 : .16) && f.wait < 0 && (going || up < 2) || off > size * .9
          if (due || far) { f.from.copy(f.p); f.t = 0; f.T = going ? clamp((1 - duty) / Math.max(freq, .2), .09, .55) : .20 + size * .18; f.gait = going; up++ }
        }
        if (f.t < 1) {
          f.t = Math.min(1, f.t + dt / f.T); const left = (1 - f.t) * f.T, lead = going ? left + duty / Math.max(freq, .2) * .5 : 0; f.to.copy(home); f.to.x += s.vx * lead; f.to.z += s.vz * lead
          // Never throws a foot farther than the leg can follow.
          const l = Math.hypot(f.to.x - home.x, f.to.z - home.z), m = size * 1.05; if (l > m) { f.to.x = home.x + (f.to.x - home.x) / l * m; f.to.z = home.z + (f.to.z - home.z) / l * m }
          f.to.y = s.ground(f.to.x, f.to.z, s.y); const k = smoothstep(f.t, 0, 1), arc = Math.sin(Math.PI * Math.min(1, f.t * 1.04)) * size * lift * (going ? 1 + Math.min(u, 1.4) * .5 : .5) * clamp(f.from.distanceTo(f.to) / (size * .3), .15, 1)
          f.p.lerpVectors(f.from, f.to, k); f.p.y = Math.max(f.from.y, f.to.y) * Math.sin(Math.PI * f.t) + lerp(f.from.y, f.to.y, k) * (1 - Math.sin(Math.PI * f.t)) + arc; f.air = Math.sin(Math.PI * f.t); if (f.t >= 1) { f.wait = .12; f.air = 0; f.p.copy(f.to) }
        }
      })
      return { u, duty, cycle, trot, gallop }
    },
    // After the body has been posed: every leg reaches for its foot, and the paw stays level with the ground.
    reach(pitch, curl = .9, out) {
      for (const f of list) { dir.copy(f.p); dir.y += f.home.y * c.object.scale.y; const b = c.bones, u = b[f.up]; if (f.slide) { inv.copy(u.parent.matrixWorld).invert(); u.position.z = c.rest[f.up].z + clamp((g.copy(dir).applyMatrix4(inv).z - c.rest[f.up].z - f.lean) * f.slide, -size * .24, size * .24) } const a = bendTo(b[f.up], b[f.low], b[f.end], dir, f.way); b[f.end].rotation.set(-(a + pitch(f)) - (f.air || 0) * curl, 0, 0); const o = out?.(f) || 0; if (o > .01) swingOut(b[f.up], b[f.low], b[f.end], o * (f.home.x > 0 ? 1 : -1)) }
    },
    jump() { for (const f of list) f.set = false }
  }
}

// ---------------------------------------------------------------------------------------------
// The skin of a body as something a hand can feel. Reads the real mesh, in whatever pose it is in, so nothing here depends on one model.
// `line` names the joints a stroke follows from the brow to the back.
export function createSkin(c, line = ['head', 'neck', 'chest']) {
  const mesh = c.mesh, geo = mesh.geometry, pos = geo.attributes.position, index = geo.index.array, bi = geo.attributes.skinIndex, bw = geo.attributes.skinWeight, S = mesh.skeleton
  c.sync?.(); c.object.updateMatrixWorld(true); S.update(); const home = c.object.matrixWorld.clone().invert(), M = new THREE.Matrix4(), B = new THREE.Matrix4(), e = M.elements
  const nor = geo.attributes.normal, blend = i => { e.fill(0); for (let k = 0; k < 4; k++) { const w = bw.getComponent(i, k); if (!w) continue; const o = bi.getComponent(i, k) * 16; for (let j = 0; j < 16; j++) e[j] += S.boneMatrices[o + j] * w } return M.multiply(mesh.bindMatrix) }
  const posed = (i, out) => out.fromBufferAttribute(pos, i).applyMatrix4(blend(i)), all = []; for (let i = 0; i < pos.count; i++) all.push(posed(i, V()).applyMatrix4(home))
  const J = line.map(n => c.bones[n].getWorldPosition(V()).applyMatrix4(home)), span = J[0].distanceTo(J[J.length - 1]), z0 = J[0].z - .24 * span, z1 = J[J.length - 1].z + .42 * span
  // The topmost skin along the middle of the body, from brow to shoulders.
  const N = 11, marks = [], a = V(), b = V(), d = V()
  for (let n = 0; n < N; n++) {
    const z = lerp(z0, z1, n / (N - 1)), x = .0007; let best = null
    for (let t = 0; t < index.length; t += 3) {
      const p = all[index[t]], q = all[index[t + 1]], r = all[index[t + 2]]; if (Math.max(p.z, q.z, r.z) < z || Math.min(p.z, q.z, r.z) > z || Math.max(p.x, q.x, r.x) < x || Math.min(p.x, q.x, r.x) > x) continue
      const D = (q.z - r.z) * (p.x - r.x) + (r.x - q.x) * (p.z - r.z); if (Math.abs(D) < 1e-12) continue; const w0 = ((q.z - r.z) * (x - r.x) + (r.x - q.x) * (z - r.z)) / D, w1 = ((r.z - p.z) * (x - r.x) + (p.x - r.x) * (z - r.z)) / D, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue
      const y = w0 * p.y + w1 * q.y + w2 * r.y; if (!best || y > best.y) best = { y, i: [index[t], index[t + 1], index[t + 2]], w: [w0, w1, w2] }
    }
    if (best) marks.push({ ...best, p: V(), n: V() })
  }
  // The skin near that line, thinned out, kept up to date while a hand is close.
  const wide = .62 * span, near = []; for (let i = 0; i < all.length; i++) { const p = all[i]; if (p.z > z0 - wide * .8 && p.z < z1 + wide && p.y > J[J.length - 1].y - .15 * span) near.push(i) }
  const gap = Math.max(1, Math.ceil(near.length / 620)), pick = near.filter((_, i) => i % gap === 0), P = pick.map(() => V()), Nn = pick.map(() => V()), n3 = new THREE.Matrix3()
  // Points of the line are joined by a smooth curve, so a stroke has no corners.
  const skin = {
    span, top: J[0].y, marks, spots: P, part: k => S.bones[bi.getX(pick[k])].name,
    update() {
      c.sync?.(); c.object.updateMatrixWorld(true); S.update()
      pick.forEach((i, k) => { blend(i); P[k].fromBufferAttribute(pos, i).applyMatrix4(M); Nn[k].fromBufferAttribute(nor, i).transformDirection(M) })
      for (const m of marks) { m.p.set(0, 0, 0); m.n.set(0, 0, 0); m.i.forEach((i, k) => { blend(i); m.p.addScaledVector(a.fromBufferAttribute(pos, i).applyMatrix4(M), m.w[k]); m.n.addScaledVector(b.fromBufferAttribute(nor, i).transformDirection(M), m.w[k]) }); m.n.normalize() }
    },
    at(k, p, n) {
      const s = clamp(k, 0, 1) * (marks.length - 1), i = Math.min(marks.length - 2, s | 0), f = s - i, q = j => marks[clamp(j, 0, marks.length - 1)], w = [(-f + 2 * f * f - f * f * f) / 2, (2 - 5 * f * f + 3 * f * f * f) / 2, (f + 4 * f * f - 3 * f * f * f) / 2, (f * f * f - f * f) / 2]
      p.set(0, 0, 0); n.set(0, 0, 0); for (let j = 0; j < 4; j++) { p.addScaledVector(q(i - 1 + j).p, w[j]); n.addScaledVector(q(i - 1 + j).n, Math.max(.05, w[j])) } n.normalize(); return p
    },
    // How far a point is outside the skin. Below zero it is inside.
    gap(p) {
      let d1 = 1e9, d2 = 1e9, d3 = 1e9, i1 = 0, i2 = 0, i3 = 0; for (let k = 0; k < P.length; k++) { const l = P[k].distanceToSquared(p); if (l < d1) { d3 = d2; i3 = i2; d2 = d1; i2 = i1; d1 = l; i1 = k } else if (l < d2) { d3 = d2; i3 = i2; d2 = l; i2 = k } else if (l < d3) { d3 = l; i3 = k } }
      let sum = 0, w = 0; for (const [k, l] of [[i1, d1], [i2, d2], [i3, d3]]) { const v = 1 / (l + 1e-5); sum += d.copy(p).sub(P[k]).dot(Nn[k]) * v; w += v } const s = sum / w, r = Math.sqrt(d1); return r > .09 ? Math.sign(s) * r : s
    }
  }
  return skin
}
