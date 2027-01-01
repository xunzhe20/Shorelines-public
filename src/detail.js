import * as THREE from 'three'
import { MeshoptSimplifier } from 'meshoptimizer/simplifier'

// Everything heavy also gets a lighter version of itself. The full one is drawn close by, the light one far away and in the water's reflection.
// Layer 0 is seen by both cameras, 1 only by the visitor, 2 only by the reflection.
export async function createDetail() {
  await MeshoptSimplifier.ready
  const list = [], bodies = [], made = new Map(), c = new THREE.Vector3()

  // Parts of a mesh that hang together, by where their corners are. Returns the faces without the parts smaller than `size`.
  function withoutSmall(geo, src, size) {
    const p = geo.attributes.position, seen = new Map(), id = new Int32Array(p.count), up = []; const top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
    for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 1000)},${Math.round(p.getY(i) * 1000)},${Math.round(p.getZ(i) * 1000)}`; let n = seen.get(k); if (n === undefined) { seen.set(k, n = up.length); up.push(n) } id[i] = n }
    for (let i = 0; i < src.length; i += 3) { const a = top(id[src[i]]); up[top(id[src[i + 1]])] = a; up[top(id[src[i + 2]])] = a }
    const box = new Map(); for (const v of src) { const t = top(id[v]), x = p.getX(v), y = p.getY(v), z = p.getZ(v), b = box.get(t); if (!b) box.set(t, [x, y, z, x, y, z]); else { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z) } }
    const out = []; for (let i = 0; i < src.length; i += 3) { const b = box.get(top(id[src[i]])); if (Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) > size) out.push(src[i], src[i + 1], src[i + 2]) } return new Uint32Array(out)
  }
  function lighter(geo, card, share, weld, small, name = '') {
    if (made.has(geo)) return made.get(geo)
    const p = geo.attributes.position, out = new THREE.BufferGeometry(); let ok = false
    for (const k in geo.attributes) out.setAttribute(k, geo.attributes[k])
    if (card) {
      // Crowns are made of small pictures of leaves: keep every other one and make it larger.
      const src = geo.index.array, up = Array.from({ length: p.count }, (_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, q = new Float32Array(p.count * 3), idx = [], parts = new Map()
      for (let i = 0; i < p.count; i++) { q[i * 3] = p.getX(i); q[i * 3 + 1] = p.getY(i); q[i * 3 + 2] = p.getZ(i) }
      for (let i = 0; i < src.length; i += 3) { const a = top(src[i]); up[top(src[i + 1])] = a; up[top(src[i + 2])] = a }
      for (let i = 0; i < src.length; i += 3) { const t = top(src[i]); if (!parts.has(t)) parts.set(t, []); parts.get(t).push(src[i], src[i + 1], src[i + 2]) }
      if (parts.size < 8) return made.set(geo, null).get(geo); let n = 0
      for (const l of parts.values()) {
        if (n++ % 2) continue; const v = [...new Set(l)], m = [0, 1, 2].map(a => v.reduce((s, k) => s + q[k * 3 + a], 0) / v.length); for (const k of v) for (let a = 0; a < 3; a++) q[k * 3 + a] = m[a] + (q[k * 3 + a] - m[a]) * 1.36
        for (const k of l) idx.push(k)
      }
      out.setAttribute('position', new THREE.BufferAttribute(q, 3)); out.setIndex(new THREE.BufferAttribute(p.count < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1)); ok = true
    } else {
      let src = new Uint32Array(geo.index.array); const whole = src.length; if (small) src = withoutSmall(geo, src, small); const cut = a => MeshoptSimplifier.simplify(src, a, 3, Math.floor(src.length * share / 3) * 3, .035, ['LockBorder', 'ErrorAbsolute'])[0]; let idx = cut(p.array)
      // Faces with sharp edges hold on to every corner. From far off those edges cannot be seen, so the corners are joined first.
      if (idx.length > src.length * .6 && weld) {
        const seen = new Map(), to = new Uint32Array(p.count), first = []
        for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`; let n = seen.get(k); if (n === undefined) { seen.set(k, n = first.length); first.push(i) } to[i] = n }
        for (const k in geo.attributes) { const a = geo.attributes[k], s = a.itemSize, v = new Float32Array(first.length * s); if (k === 'normal') { for (let i = 0; i < p.count; i++) for (let j = 0; j < 3; j++) v[to[i] * 3 + j] += a.array[i * 3 + j]; for (let i = 0; i < v.length; i += 3) { const l = Math.hypot(v[i], v[i + 1], v[i + 2]) || 1; v[i] /= l; v[i + 1] /= l; v[i + 2] /= l } } else first.forEach((q, n) => { for (let j = 0; j < s; j++) v[n * s + j] = a.getComponent(q, j) }); out.setAttribute(k, new THREE.BufferAttribute(v, s)) }
        src = src.map(i => to[i]); idx = cut(out.attributes.position.array)
      }
      if (idx.length > whole * .6 && /^(root|dead|driftwood)/.test(name)) idx = MeshoptSimplifier.simplifySloppy(src, out.attributes.position.array, 3, null, Math.floor(whole * .3 / 3) * 3, .02)[0]
      if (idx.length < whole * .8) { out.setIndex(new THREE.BufferAttribute(out.attributes.position.count < 65536 ? new Uint16Array(idx) : idx, 1)); ok = true }
    }
    if (!geo.boundingSphere) geo.computeBoundingSphere(); out.boundingSphere = geo.boundingSphere
    return made.set(geo, ok ? out : null).get(geo)
  }
  return {
    list,
    // One mesh that is spread over the whole site is cut into squares, so that only the squares in view are drawn and only the near ones in full.
    split(root, { cell = 11, least = 1500, spread = 9 } = {}) {
      const found = []; root.traverse(o => { if (o.isMesh && !(o.isInstancedMesh && o.count > 1) && !o.isSkinnedMesh && o.geometry.index && !o.material.transparent && o.material.customProgramCacheKey() !== 'ground' && o.geometry.index.count / 3 > least) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > spread) found.push(o) } })
      for (const o of found) {
        const g = o.geometry, p = g.attributes.position, src = g.index.array, cells = new Map()
        for (let i = 0; i < src.length; i += 3) { const x = (p.getX(src[i]) + p.getX(src[i + 1]) + p.getX(src[i + 2])) / 3, z = (p.getZ(src[i]) + p.getZ(src[i + 1]) + p.getZ(src[i + 2])) / 3, k = `${Math.round(x / cell)},${Math.round(z / cell)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(src[i], src[i + 1], src[i + 2]) }
        const turn = new THREE.Matrix4(); o.updateMatrix(); if (o.isInstancedMesh) { o.getMatrixAt(0, turn); turn.premultiply(o.matrix) } else turn.copy(o.matrix)
        for (const idx of cells.values()) {
          const part = new THREE.BufferGeometry(), box = new THREE.Box3(), m = new THREE.Mesh(part, o.material); for (const k in g.attributes) part.setAttribute(k, g.attributes[k]); part.setIndex(new THREE.BufferAttribute(p.count < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1))
          for (const i of idx) box.expandByPoint(c.fromBufferAttribute(p, i)); part.boundingSphere = box.getBoundingSphere(new THREE.Sphere())
          m.name = o.name; turn.decompose(m.position, m.quaternion, m.scale); m.layers.mask = o.layers.mask; m.renderOrder = o.renderOrder; m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; Object.assign(m.userData, o.userData); o.parent.add(m)
        }
        o.removeFromParent()
      }
      return found.length
    },
    // Finds what is worth splitting in a finished group.
    add(root, { reach = 13, share = .25, least = 1200, weld = false, small = 0, only = () => true } = {}) {
      const found = []; root.traverse(o => { if (o.isMesh && o.geometry.index && !o.material.transparent && only(o) && o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1) > least) found.push(o) })
      for (const o of found) {
        const geo = lighter(o.geometry, !!o.material.alphaTest || /^(forest|creeper)/.test(o.material.customProgramCacheKey()), share, weld, small, o.material.customProgramCacheKey()); if (!geo) continue
        const far = o.isInstancedMesh ? new THREE.InstancedMesh(geo, o.material, o.count) : new THREE.Mesh(geo, o.material); if (o.isInstancedMesh) { far.instanceMatrix = o.instanceMatrix; far.boundingSphere = o.boundingSphere }
        far.position.copy(o.position); far.quaternion.copy(o.quaternion); far.scale.copy(o.scale); far.renderOrder = o.renderOrder; far.userData.light = true; far.userData.small = o.userData.small; far.castShadow = false; far.receiveShadow = o.receiveShadow; o.parent.add(far)
        const mirror = o.layers.isEnabled(0); o.layers.set(1); mirror ? far.layers.set(2) : far.layers.disableAll()
        o.updateWorldMatrix(true, false); const s = (o.isInstancedMesh ? o.boundingSphere : (o.geometry.boundingSphere || o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)).clone().applyMatrix4(o.matrixWorld)
        list.push({ o, far, s, reach, near: true })
      }
    },
    // Animals and people: one body, with a lighter set of faces for when it is far away, for shadows, and never drawn when it is out of sight.
    body(object, reach, size) {
      object.traverse(o => {
        if (!o.isSkinnedMesh) return; const near = o.geometry, far = lighter(near, false, .30, false) || near; far.boundingSphere = near.boundingSphere
        o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, size * .5, 0), size); o.frustumCulled = true; o.userData.lighter = far; bodies.push({ o, object, near, far, reach })
      })
    },
    update(p, all) {
      for (const b of bodies) b.o.geometry = !all && c.copy(b.object.position).distanceTo(p) > b.reach ? b.far : b.near
      for (const d of list) {
        const near = !!all || c.copy(d.s.center).setY(p.y).distanceTo(p) - d.s.radius < d.reach + (d.near ? 1 : 0); if (near === d.near) continue
        d.near = near; d.o.visible = near; d.o.userData.hide = !near; near ? d.far.layers.disable(1) : d.far.layers.enable(1)
      }
    }
  }
}
