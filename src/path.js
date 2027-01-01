// Finds a way round obstacles for click-to-walk. `move(x, z, foot, on)` returns where the feet land, or null when blocked.
const CELL = .35, LIMIT = 26000
const AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]]

// `eager` above 1 looks harder in the direction of the goal and gives up on small detours sooner: far fewer places are tried.
export function findPath(from, to, move, limit = LIMIT, eager = 1) {
  const clear = (a, b) => {
    const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / .12); let y = a.y, on = a.on
    for (let i = 1; i <= n; i++) { const s = move(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, y, on); if (!s) return null; y = s.y; on = s.name }
    return { x: b.x, z: b.z, y, on }
  }
  if (clear(from, to)) return [to]
  const id = (i, j) => (i + 512) * 1024 + j + 512, seen = new Map(), heap = []
  const push = n => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].f <= n.f) break; heap[i] = heap[p]; i = p } heap[i] = n }
  const pop = () => {
    const top = heap[0], n = heap.pop(); if (!heap.length) return top
    let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= n.f) break; heap[i] = heap[c]; i = c }
    heap[i] = n; return top
  }
  const first = { i: 0, j: 0, x: from.x, z: from.z, y: from.y, on: from.on, g: 0, h: Math.hypot(to.x - from.x, to.z - from.z), back: null }
  first.f = first.h * eager; seen.set(id(0, 0), first); push(first)
  let best = first
  while (heap.length && seen.size < limit) {
    const c = pop(); if (c.done) continue; c.done = true
    if (c.h < best.h) best = c
    if (c.h < CELL * .8) break
    for (const [di, dj, w] of AROUND) {
      const i = c.i + di, j = c.j + dj, k = id(i, j), old = seen.get(k), g = c.g + w * CELL
      if (old && (old.done || old.g <= g)) continue
      const x = from.x + i * CELL, z = from.z + j * CELL
      const mid = move((c.x + x) / 2, (c.z + z) / 2, c.y, c.on), s = mid && move(x, z, mid.y, mid.name); if (!s) continue
      const h = Math.hypot(to.x - x, to.z - z), n = { i, j, x, z, y: s.y, on: s.name, g, h, f: g + h * eager, back: c }
      seen.set(k, n); push(n)
    }
  }
  const line = []; for (let n = best; n; n = n.back) line.unshift(n)
  if (clear(best, to)) line.push(to)
  // Cut corners wherever the straight line is free.
  const out = []; let a = { ...line[0] }
  for (let k = 0; k < line.length - 1;) {
    let m = Math.min(line.length - 1, k + 60), end = null
    while (m > k + 1 && !(end = clear(a, line[m]))) m--
    a = end || { ...line[m] }; k = m; out.push(line[m])
  }
  return out
}
