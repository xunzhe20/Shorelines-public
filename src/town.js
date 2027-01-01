import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from './company.js'

// The old town as it was: five floors of printed clay, each a little smaller than the one below, and a stair that runs down on purpose.
// In model units: the ground floor is .72 across and a floor is .085 high. The same town stands small in the forest basin and, much larger, in the old robot's photographs.
export const FLOOR = .085, RINGS = [.36, .315, .26, .20, .135]
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647
const RED = [.36, .135, .070], PALE = [.47, .39, .29], GREEN = [.15, .19, .10], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)

// One building: four thin printed layers, no two quite the same width.
function block(list, r, x, y, z, w, h, d, turn, tone, n = 4) {
  for (let i = 0; i < n; i++) { const k = [1, .955, .985, .93, .97][i % 5] * (.985 + r() * .03), c = tone.map(v => v * (.80 + (i % 2) * .26 + r() * .10)); list.push(paint(new THREE.CylinderGeometry(.5 * .97, .5, h / n * .98, 9).rotateY(.35).scale(w * k * 1.12, 1, d * k * 1.12).rotateY(turn).translate(x, y + h * (i + .5) / n, z), c, c.map(v => v * 1.18))) }
}
const slot = (list, x, y, z, turn, w, h) => list.push(paint(new THREE.BoxGeometry(w, h, .010).translate(0, h / 2, 0).rotateY(turn).translate(x, y, z), [.030, .020, .014]))

export function buildTown() {
  const r = seeded(4711), list = [], lamps = []
  RINGS.forEach((R, f) => {
    const y = f * FLOOR, n = [10, 9, 7, 6, 4][f], tone = f < 1 ? mix(PALE, GREEN, .45) : f < 2 ? mix(PALE, RED, .2) : mix(PALE, RED, .45 + f * .13)
    list.push(paint(new THREE.CylinderGeometry(R * .80, R * .82, FLOOR, 18).translate(0, y + FLOOR / 2, 0), mix(tone, [0, 0, 0], .35), tone)) // the middle, and the terrace on top
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + (i + .5) / n * Math.PI * 2 + (r() - .5) * .10, gap = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))); let w = 2 * Math.PI * R / n * (.80 + r() * .16); const d = .085 + r() * .05, h = FLOOR * (1 + r() * (f === 4 ? .5 : .22)), q = R - d * .46
      if (gap * R < .046 + w / 2) { w = 2 * (gap * R - .046); if (w < .05) continue }
      const x = Math.cos(a) * q, z = Math.sin(a) * q, turn = -a + Math.PI / 2; block(list, r, x, y, z, w, h, d, turn, mix(tone, r() < .4 ? PALE : RED, r() * .5))
      const ox = Math.cos(a) * (q + d * .53), oz = Math.sin(a) * (q + d * .53); slot(list, ox, y + .014, oz, turn, .024, .046); if (w > .13) { const t = .042; slot(list, ox - Math.sin(a) * t, y + .036, oz + Math.cos(a) * t, turn, .013, .020); slot(list, ox + Math.sin(a) * t, y + .036, oz - Math.cos(a) * t, turn, .013, .020) }
      if (r() < .35) list.push(paint(new THREE.SphereGeometry(.5, 8, 5, 0, 6.283, 0, 1.571).scale(w * .55, .040, d * .8).rotateY(turn).translate(x, y + h - .002, z), mix(RED, PALE, .3)))
      lamps.push({ f, a, p: [Math.cos(a) * (q + d * .53 + .010), y + .046, Math.sin(a) * (q + d * .53 + .010)] })
    }
  })
  // The stair, from the top floor straight down and on past the lowest wall.
  const steps = 30; for (let i = 0; i < steps; i++) { const k = i / (steps - 1), y = 4 * FLOOR * (1 - k), z = .207 + k * .215, c = mix(PALE, i % 5 === 2 ? RED : PALE, .6); list.push(paint(new THREE.BoxGeometry(.082, Math.max(.014, y * .5), .015).translate(0, y - Math.max(.014, y * .5) / 2 + .010, z), mix(c, GREEN, k * .5).map(v => v * .7), c)) }
  // On the roof two posts, a beam, and the bell.
  const top = 5 * FLOOR; for (const x of [-.034, .034]) list.push(paint(new THREE.CylinderGeometry(.0050, .0065, .105, 6).translate(x, top + .050, 0), [.12, .075, .045])); list.push(paint(new THREE.CylinderGeometry(.005, .005, .092, 6).rotateZ(Math.PI / 2).translate(0, top + .100, 0), [.12, .075, .045]))
  const bell = [0, top + .070, 0]; list.push(paint(new THREE.CylinderGeometry(.0075, .018, .030, 10).translate(...bell), [.20, .13, .05], [.40, .27, .10]))
  return { geo: mergeGeometries(list), lamps, bell }
}
// A small town of the same kind, further out: a few houses close together on a rock.
export function hamlet(list, x, y, z, seed, s = 1) {
  const r = seeded(seed), spots = [[0, 0, .085, .105], [.066, .026, .066, .070], [-.058, .036, .066, .058], [.012, -.062, .070, .078], [-.050, -.040, .05, .045]]
  spots.forEach(([a, b, w, h], i) => { const t = mix(PALE, RED, .25 + r() * .6); block(list, r, x + a * s, y, z + b * s, w * s, h * s, w * s * .95, r() * 3, t, h > .07 ? 4 : 3); const g = Math.atan2(-z, -x); slot(list, x + a * s + Math.cos(g) * w * s * .54, y + .016 * s, z + b * s + Math.sin(g) * w * s * .54, -g + Math.PI / 2, .016 * s, .028 * s) })
}
