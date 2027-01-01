import * as THREE from 'three'
import { patch, dull } from './shared.js'

// The survey area. Nothing fences it in: the edge is planted, so the shore seems to carry on.
export function createBoundary(points, terrain) {
  const poly = points.map(([x, y]) => [x, -y])
  const inside = (x, z, margin = 0) => {
    let hit = false, near = Infinity
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[j]
      if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit
      if (margin) { const dx = bx - ax, dz = bz - az, t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); near = Math.min(near, Math.hypot(x - ax - dx * t, z - az - dz * t)) }
    }
    return hit && near >= margin
  }
  // Distance to the nearest edge, from either side.
  const away = (x, z) => { let d = Infinity; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j], dx = bx - ax, dz = bz - az, t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)) } return d }
  const stops = []
  poly.forEach(([ax, az], i) => { const [bx, bz] = poly[(i + 1) % poly.length], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.3)); for (let k = 0; k < n; k++) stops.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]) })
  const land = stops.map(([x, z]) => terrain.heightAt(x, z) > -.02)
  const group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1)
  const mat = (color, roughness = .85) => patch(dull({ color: new THREE.Color(...color), side: THREE.DoubleSide }), { key: 'edge' })
  const wood = mat([.27, .19, .12]), orange = mat([.46, .20, .10], .8)
  const inst = (geo, material, list) => { const o = new THREE.InstancedMesh(geo, material, list.length); list.forEach((x, i) => o.setMatrixAt(i, x)); o.castShadow = true; o.receiveShadow = true; o.computeBoundingSphere(); group.add(o); return o }
  const rnd = i => (Math.sin(i * 127.1) * 43758.5) % 1
  // Trees, roots, fallen trunks and deep water make the edge. A few old survey stakes mark it on open sand.
  const open = stops.filter(([x, z], i) => land[i] && i % 4 === 1 && (terrain.maskAt(x, z)?.[1] ?? 1) < .3 && terrain.heightAt(x, z) > .3)
  const stakes = open.map(([x, z], i) => m.clone().compose(new THREE.Vector3(x, terrain.heightAt(x, z) + .26, z), q.setFromEuler(e.set(rnd(i) * .16, rnd(i + 9) * 3, rnd(i + 5) * .18)), one))
  if (stakes.length) {
    inst(new THREE.CylinderGeometry(.020, .030, .78, 6), wood, stakes)
    const flag = new THREE.BufferGeometry(); flag.setAttribute('position', new THREE.Float32BufferAttribute([0, .36, 0, 0, .25, 0, .21, .27, .03], 3)); flag.computeVertexNormals()
    inst(flag, orange, stakes.filter((_, i) => i % 2 === 0))
  }
  return { group, inside, away, poly }
}
