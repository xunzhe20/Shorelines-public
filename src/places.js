// Floors, steps, walls and roofs that come with the stations. They are drawn in Blender as empties.
const UP = .30, DOWN = .42, BODY = .30 // tallest step up, tallest step down and body radius, in metres

// Uneven stone that can be walked on, under and through: for every small cell, the heights between which it is solid.
export function readRelief(buffer, place) {
  if (!buffer || !place) return null
  const n = new DataView(buffer).getUint32(0, true), heads = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), at0 = 4 + n
  const c = Math.cos(place.turn), s = Math.sin(place.turn), ox = place.at[0], oy = place.at[1], oz = place.at[2]
  const patches = heads.map(h => ({ ...h, x1: h.x0 + h.st * (h.nx - 1), y1: h.y0 + h.st * (h.ny - 1), idx: new Uint16Array(buffer, at0 + h.idx, h.nx * h.ny + 1), span: new Int16Array(buffer, at0 + h.span, h.n) }))
  // The patches seldom overlap, so the last one used is tried first.
  let near = patches[0]
  const each = (x, z, fn) => {
    const u = x - ox, v = -z - oy, a = u * c + v * s, b = -u * s + v * c
    const test = p => { if (a < p.x0 || b < p.y0 || a > p.x1 || b > p.y1) return false; const k = Math.round((b - p.y0) / p.st) * p.nx + Math.round((a - p.x0) / p.st); if (p.idx[k] === p.idx[k + 1]) return false; near = p; return fn(p, p.idx[k], p.idx[k + 1]) }
    if (test(near)) return true; const first = near
    for (const p of patches) if (p !== first && test(p)) return true
    return false
  }
  return {
    // Highest surface that can be stepped onto from `reach`, with room above it.
    step(x, z, reach, above) { let y = null; each(x, z, (p, i, e) => { for (; i < e; i++) { const t = p.span[i * 2 + 1] / 100 + oz; if (t > above && t <= reach && (y === null || t > y) && (i + 1 === e || p.span[i * 2 + 2] / 100 + oz > t + 1.2)) y = t } return false }); return y },
    // Is there stone between these two heights?
    fills(x, z, a, b) { return each(x, z, (p, i, e) => { for (; i < e; i++) if (p.span[i * 2 + 1] / 100 + oz > a && p.span[i * 2] / 100 + oz < b) return true; return false }) },
    top(x, z) { let y = null; each(x, z, (p, i, e) => { const t = p.span[e * 2 - 1] / 100 + oz; if (y === null || t > y) y = t; return false }); return y },
    // World position of a point given in the town's own axes.
    at(x, y, z) { return [ox + x * c - y * s, z + oz, -(oy + x * s + y * c)] }
  }
}
const RING = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4) * .21, Math.sin(i * Math.PI / 4) * .21])

export function createPlaces({ floors = [], walls = [], roofs = [], relief = null }, terrain) {
  // Blender's north is -z here, so depth directions are flipped once.
  const slab = ([x, y, z, w, d, dx, dy, rise, name]) => ({ x, z: -y, y: z, w, d, dx, dz: -dy, rise, name })
  const F = floors.map(slab), R = roofs.map(slab), W = walls.map(([ax, ay, bx, by, r, top]) => ({ ax, az: -ay, bx, bz: -by, r, top }))
  // Height of a slab at a point, or null when the point is outside it by more than `grow`.
  const at = (s, x, z, grow = 0) => {
    const ex = x - s.x, ez = z - s.z, v = ex * s.dx + ez * s.dz, u = ex * -s.dz + ez * s.dx
    if (Math.abs(u) > s.w + grow || Math.abs(v) > s.d + grow) return null
    return s.y + s.rise * Math.max(-1, Math.min(1, v / s.d))
  }
  const near = (w, x, z) => {
    const dx = w.bx - w.ax, dz = w.bz - w.az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - w.ax) * dx + (z - w.az) * dz) / l)) : 0
    return [w.ax + dx * t, w.az + dz * t]
  }

  return {
    // Where the feet land when moving from height `foot`; null when a ledge is in the way.
    stand(x, z, foot, fromFloor, tall = 1.45) {
      const land = terrain.heightAt(x, z); let y = land, name = null
      for (const s of F) { const h = at(s, x, z); if (h !== null && h <= foot + UP && h > y - .02) { y = Math.max(h, land); name = s.name } }
      if (relief) {
        let h = relief.step(x, z, foot + UP + .08, y - .02)
        // A foot reaches across small gaps and over edges.
        if (h === null || h < foot - .22) for (const [a, b] of RING) { const e = relief.step(x + a * .85, z + b * .85, foot + .12, foot - .30); if (e !== null && (h === null || e > h)) h = e }
        if (h !== null) { y = Math.max(h, land); name = 'Ruin' }
        if (relief.fills(x, z, y + .04, y + tall)) return null
        for (const [a, b] of RING) if (relief.fills(x + a, z + b, y + UP + .14, y + tall - .05)) return null
      }
      for (const s of F) { const h = at(s, x, z, BODY - .04); if (h !== null && h > Math.min(foot, y) + UP && h > y + UP && h < foot + 1.6) return null }
      if (fromFloor && foot - y > DOWN) return null
      return { y, name }
    },
    top(x, z) { let y = terrain.heightAt(x, z), name = null; for (const s of F) { const h = at(s, x, z); if (h !== null && h > y) { y = h; name = s.name } } const r = relief?.top(x, z); if (r != null && r > y) { y = r; name = 'Ruin' } return { y, name } },
    relief,
    // Whether there is a stone ceiling not far above.
    covered(x, y, z) { return !!relief?.fills(x, z, y + 1.7, y + 6) || R.some(s => { const h = at(s, x, z); return h !== null && h > y + 1 }) },
    solid(x, y, z) { return y < terrain.heightAt(x, z) || F.some(s => { const h = at(s, x, z); return h !== null && y < h && y > h - .3 }) || !!relief?.fills(x, z, y, y + .02) },
    push(p) {
      for (const w of W) {
        const [x, z] = near(w, p.x, p.z), ex = p.x - x, ez = p.z - z, d = Math.hypot(ex, ez), min = w.r + BODY
        if (d < min && d > 1e-4) { p.x = x + ex / d * min; p.z = z + ez / d * min }
      }
    },
    blocked(x, z, slack = 0) { for (const w of W) { const [a, b] = near(w, x, z); if (Math.hypot(x - a, z - b) < w.r + BODY + .01 - slack) return true } return false },
    // How far the camera can sit from the robot before it meets a wall or a roof.
    clear(o, e) {
      const dx = e.x - o.x, dy = e.y - o.y, dz = e.z - o.z, l = Math.hypot(dx, dy, dz), n = Math.ceil(l / .07)
      let deep = 0
      const under = R.map(s => { const h = at(s, o.x, o.z); return h !== null && h > o.y })
      for (let i = 1; i <= n; i++) {
        const t = i / n, x = o.x + dx * t, y = o.y + dy * t, z = o.z + dz * t
        // A thin finger of stone may pass in front of the camera; anything thicker brings it closer.
        if (relief) { deep = relief.fills(x, z, y - .06, y + .06) ? deep + 1 : 0; if (deep > 2) return Math.max(0, l * t - .30) }
        for (const w of W) if (y < w.top && y > w.top - 4) { const [a, b] = near(w, x, z); if (Math.hypot(x - a, z - b) < w.r + .10 && Math.hypot(o.x - a, o.z - b) > w.r + .10) return Math.max(0, l * t - .12) }
        for (let k = 0; k < R.length; k++) { const h = at(R[k], x, z); if (h !== null && (under[k] ? y > h - .16 : y > h - .16 && y < h + .16)) return Math.max(0, l * t - .12) }
      }
      return l
    }
  }
}
