import * as THREE from 'three'

// Other settlements of the same people, standing in the water round the one that can be walked. Four forms (tools/settle.py), turned and placed so that each reads as its own small group.
const PLACES = [
  // form, x, z, turn, size: a group off the jetty, one beyond the ruin, one to the north, one far out
  ['court', 43, 9, 2.3, 1.05], ['footings', 55, 20, .6, 1.1], 
  ['towers', 46, -23, .4, 1.05], ['arcade', 61, -33, -.5, 1.15], ['footings', 37, -33, 1.9, 1],
  ['court', 27, -52, .2, 1.15], ['towers', 9, -61, 2.6, .9], ['footings', 18, -44, .9, .9],
  ['court', 84, -44, -.8, 1.4], ['arcade', 78, 34, 2.0, 1.3]
]
export function createSettlements(buffer, material) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n, forms = {}, group = new THREE.Group(), T = { i2: Int16Array, i1: Int8Array, u1: Uint8Array, u2: Uint16Array }
  for (const h of head) {
    const [q, nor, col, tri] = h.data.map(([at, len, k]) => new T[k](buffer, base + at, len)), g = new THREE.BufferGeometry(), pos = new Float32Array(h.verts * 3), uv = new Float32Array(h.verts * 2); for (let i = 0; i < h.verts; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = q[i * 4 + k] / 32767 * h.span; uv[i * 2] = pos[i * 3]; uv[i * 2 + 1] = pos[i * 3 + 1] }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(tri, 1)); g.computeBoundingSphere(); forms[h.name] = g
  }
  for (const [k, x, z, turn, size] of PLACES) { const m = new THREE.Mesh(forms[k], material); m.position.set(x, -.14, z); m.rotation.y = turn; m.scale.setScalar(size); m.updateMatrixWorld(true); m.matrixAutoUpdate = false; m.receiveShadow = false; group.add(m) }
  return group
}
