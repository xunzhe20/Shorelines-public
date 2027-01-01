// The loading picture: the bay as survey lines, black on white like the website, with a strip of typed marks under it. It only needs a 2D canvas, so it can run away from the page's own thread.
const STEPS = [[0, 'Sounding the bay'], [.10, 'Raising the ground'], [.30, 'Growing the stone'], [.62, 'Waking the animals'], [.80, 'Lighting the lamps'], [.97, 'Opening the shore']]
const MARKS = '~-=+*:.', N = 64, M = 40, INK = '#191919', MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace'
export function createDrawing(c, { calm = false, done } = {}) {
  const g = c.getContext('2d', { alpha: false }), h = new Float32Array(N * M), px = new Float32Array(N), py = new Float32Array(N); let real = null, to = 0, now = 0, have = 0, t0 = 0, live = true, w = 1, tall = 1, last = 0, spots = [], told = false
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) h[j * N + i] = Math.sin(i * .21 + 1) * Math.cos(j * .27) * .5 + Math.sin(i * .53 + j * .31) * .22
  const tick = globalThis.requestAnimationFrame ? f => requestAnimationFrame(f) : f => setTimeout(() => f(performance.now()), 16)
  const paper = () => {
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, w, tall); const s = w < 760 ? 78 : 205, x0 = s / 2
    g.fillStyle = '#9da4b02e'; for (let x = x0; x < w; x += s) g.fillRect(x, 0, 1, tall); for (let y = x0; y < tall; y += s) g.fillRect(0, y, w, 1)
    g.fillStyle = '#9da4b0b0'; for (let x = x0; x < w; x += s) for (let y = x0; y < tall; y += s) { g.fillRect(x - 3, y, 7, 1); g.fillRect(x, y - 3, 1, 7) }
  }
  const draw = t => {
    if (!live) return; tick(draw); t0 ||= t; const dt = Math.min(.05, (t - last) / 1000); last = t
    now += (to - now) * (1 - Math.exp(-3.4 * dt)); if (have) have = Math.min(1, have + dt * .9); if (!told && now > .985) { told = true; done?.() }
    const s = (t - t0) / 1000, turn = calm ? .5 : .5 + s * .045, cs = Math.cos(turn), sn = Math.sin(turn), S = Math.min(w * .0125, tall * .020), cx = w / 2, cy = tall * .47
    const put = (i, j, y) => { const x = i - N / 2, z = (j - M / 2) * 1.5, a = x * cs - z * sn, b = x * sn + z * cs, d = 1 + b * .006; return [cx + a * S * d, cy + (b * .40 - y * 3.4) * S * d] }
    paper(); g.lineJoin = 'round'; const sweep = now * (M + 3), ease = have * have * (3 - 2 * have); let old = new Path2D()
    for (let j = 0; j < M; j++) {
      const k = Math.max(0, Math.min(1, sweep - j)); if (!k) break; const fresh = Math.max(0, 1 - (sweep - j) / 5), end = Math.ceil(k * N), path = fresh ? new Path2D() : old
      for (let i = 0; i < end; i++) { const q = j * N + i, [x, v] = put(i, j, real ? h[q] * (1 - ease) + real[q] * ease : h[q]); i ? path.lineTo(x, v) : path.moveTo(x, v) }
      if (fresh) { g.strokeStyle = INK; g.globalAlpha = .30 + fresh * .70; g.lineWidth = .8 + fresh * .9; g.stroke(path) }
    }
    // Lines that have settled are one stroke together.
    g.strokeStyle = INK; g.globalAlpha = .30; g.lineWidth = .8; g.stroke(old)
    // The places appear on the drawing as their part of the shore arrives.
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `400 12px ${MONO}`
    spots.forEach((p, n) => { const a = Math.max(0, Math.min(1, (now - .45 - n * .08) * 9)); if (!a) return; const [x, y] = put(p.i, p.j, p.y), up = 34 * a, tw = g.measureText(p.name).width; g.globalAlpha = a; g.fillStyle = INK; g.fillRect(x - .5, y - up, 1, up); g.fillRect(x - 2.5, y - 2.5, 5, 5); g.fillStyle = '#fff'; g.fillRect(x + 4, y - up - 8, tw + 6, 16); g.fillStyle = INK; g.fillText(p.name, x + 7, y - up) })
    const len = Math.min(44, Math.floor(w / 13)), full = Math.round(now * len); let q = ''; for (let i = 0; i < len; i++) q += i < full ? MARKS[Math.abs(Math.floor(Math.sin(i * 12.9 + (i > full - 6 && !calm ? Math.floor(s * 12) : 0) * 3.1) * 43758) % 4)] : i === full ? '|' : MARKS[6]
    const low = tall - Math.max(tall * .04, 22), step = STEPS.filter(p => now >= p[0]).pop()[1]; g.textAlign = 'center'; g.globalAlpha = 1; g.fillStyle = INK; g.font = `400 15px ${MONO}`; g.fillText(q, cx, low - 77); g.font = `400 12px ${MONO}`; g.fillStyle = '#4e4e4e'; g.fillText(`${String(Math.min(100, Math.round(now * 100))).padStart(3, '0')}  ${step}`, cx, low - 50)
  }
  return {
    start() { tick(draw) }, size(W, H, k) { w = W; tall = H; c.width = Math.round(W * k); c.height = Math.round(H * k); g.setTransform(k, 0, 0, k, 0, 0); paper() },
    progress(v) { to = Math.max(to, v) }, ground(v) { real = v; have = .01 }, places(v) { spots = v }, stop() { live = false }
  }
}
export const GRID = [N, M]
