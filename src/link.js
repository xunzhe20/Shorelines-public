// The moment a tablet is pressed: its screen is picked up by four corner marks, carried across to the right as a frame, and the page appears inside it. From then on the corners belong to the page itself (`.corners` in style.css), so they move with it.
// The robot dog does it its own way: a fan of light from its head comes down over the page, line by line, as it does over a repair. Drawn as plain lines over the shore.
const NS = 'http://www.w3.org/2000/svg', clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), out = t => 1 - (1 - t) ** 4, both = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
export function createLink(root, { calm = false } = {}) {
  const svg = document.createElementNS(NS, 'svg'), path = c => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); svg.append(p); return p }
  svg.setAttribute('class', 'link'); svg.setAttribute('aria-hidden', 'true'); const fill = path('sheet'), ghost = path('ghost'), ties = path('ties'), marks = path('marks'), beam = path('beam'), edge = path('edge'); root.append(svg)
  let state = null, raf = 0
  const box = r => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]], mix = (a, b, t) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]), poly = q => `M${q.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}Z`
  // Corner marks: a short stroke along both sides of every corner.
  const corners = (q, len) => q.map((p, i) => [q[(i + 1) % 4], q[(i + 3) % 4]].map(n => { const dx = n[0] - p[0], dy = n[1] - p[1], d = Math.max(1, Math.hypot(dx, dy)), l = Math.min(len, d * .4); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}l${(dx / d * l).toFixed(1)} ${(dy / d * l).toFixed(1)}` }).join('')).join('')
  function draw() {
    const s = state; if (!s) return; if (s.fan) return shine(s); const now = performance.now(), t = (now - s.t0) / 1000, from = s.from() || (s.last ??= box({ x: innerWidth * .5 - 40, y: innerHeight * .6, w: 80, h: 50 })), to = box(s.to()); s.last = from; svg.style.display = 'block'
    const T = s.way > 0 ? clamp(t / .62) : 1 - clamp(t / .34), grab = s.way > 0 ? out(clamp(t / .16)) : 1, k = s.way > 0 ? both(clamp((t - .12) / .40)) : 1 - both(clamp(t / .30)), q = mix(from, to, k), wide = 1 + (1 - grab) * .5
    const c = from.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]), g = k ? q : from.map(p => [c[0] + (p[0] - c[0]) * wide, c[1] + (p[1] - c[1]) * wide])
    marks.setAttribute('d', corners(g, 12 + 12 * k)); marks.style.opacity = s.way > 0 ? grab * (1 - clamp((t - .66) / .2)) : 1 - clamp((t - .24) / .10); const moving = Math.sin(clamp(k) * Math.PI)
    ghost.setAttribute('d', moving > .02 ? poly(mix(from, to, Math.max(0, k - .10))) + poly(mix(from, to, Math.max(0, k - .22))) : ''); ghost.style.opacity = moving * .5
    ties.setAttribute('d', moving > .02 ? from.map((p, i) => `M${p.join(' ')}L${q[i].join(' ')}`).join('') : ''); ties.style.opacity = moving * .7
    fill.setAttribute('d', poly(q)); fill.style.opacity = s.way > 0 ? (T < 1 ? .20 * clamp(k * 3) : 0) : .16 * (1 - clamp(t / .34))
    if (s.way > 0 && !s.done && t > .44) { s.done = true; s.then?.() }
    if (s.way < 0 && t > .36) { state = null; svg.style.display = 'none'; return }
    if (s.way > 0 && t > .9) { svg.style.display = 'none'; return }
    raf = requestAnimationFrame(draw)
  }
  const clear = () => [fill, ghost, ties, marks, beam, edge].forEach(p => p.setAttribute('d', ''))
  // The light opens towards the page, runs down it in .75 s (the same time the page takes to uncover, in style.css) and goes out. Closing, it runs back up.
  function shine(s) {
    const t = (performance.now() - s.t0) / 1000, to = s.to(), p = s.from() || (s.last ??= [innerWidth * .4, innerHeight * .5]); s.last = p; svg.style.display = 'block'
    const up = s.way > 0 ? out(clamp(t / .25)) : 1, k = s.way > 0 ? clamp((t - .25) / .75) : 1 - clamp(t / .30), y = to.y + Math.min(to.h, innerHeight - to.y) * k, gone = s.way > 0 ? 1 - clamp((t - .98) / .25) : 1 - clamp((t - .22) / .14), a = [p[0] + (to.x - p[0]) * up, p[1] + (y - p[1]) * up], b = [p[0] + (to.x + to.w - p[0]) * up, p[1] + (y - p[1]) * up]
    beam.setAttribute('d', `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${a.map(v => v.toFixed(1)).join(' ')}L${b.map(v => v.toFixed(1)).join(' ')}Z`); edge.setAttribute('d', `M${a.map(v => v.toFixed(1)).join(' ')}L${b.map(v => v.toFixed(1)).join(' ')}`); beam.style.opacity = gone * (.22 + .05 * Math.sin(t * 61)); edge.style.opacity = gone; const band = 26 * up; fill.setAttribute('d', `M${a[0].toFixed(1)} ${(a[1] - band).toFixed(1)}H${b[0].toFixed(1)}V${a[1].toFixed(1)}H${a[0].toFixed(1)}Z`); fill.style.opacity = gone * .30
    if (s.way > 0 && !s.done && t > .25) { s.done = true; s.then?.() }
    if (s.way < 0 && t > .36) { state = null; svg.style.display = 'none'; return }
    if (s.way > 0 && t > 1.3) { svg.style.display = 'none'; return }
    raf = requestAnimationFrame(draw)
  }
  return {
    get active() { return !!state },
    // `from` gives the four corners of the tablet's picture on the display, `to` the place of the page. With `fan`, `from` gives one point instead: the lens the light comes from.
    open(from, to, then, { fan = false } = {}) { cancelAnimationFrame(raf); if (calm) { state = null; then(); return } state = { from, to, then, way: 1, t0: performance.now(), done: false, fan }; clear(); svg.style.zIndex = fan ? 4 : ''; draw() },
    close() { if (!state) return; cancelAnimationFrame(raf); if (!state.done) state.then = null; state.way = -1; state.t0 = performance.now(); draw() }
  }
}
