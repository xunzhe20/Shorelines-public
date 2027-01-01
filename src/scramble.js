// Loading, in words only: a few lines of typed text that come out of random signs one letter at a time, with a count beside them.
const SIGNS = '/\\<>[]{}=+*#%-_:.01', pick = () => SIGNS[Math.random() * SIGNS.length | 0]
export function createScramble(el, lines, { calm = false } = {}) {
  el.textContent = ''; const rows = lines.map(() => { const p = document.createElement('p'); el.append(p); return p }), t0 = performance.now(); let to = .1, now = 0, live = true, last = 0, id = 0
  const tick = t => {
    if (!live) return; id = requestAnimationFrame(tick); if (t - last < 40) return; const s = (t - t0) / 1000; last = t; now += (to - now) * .16; to = Math.min(.94, to + (.94 - to) * .012)
    lines.forEach((l, i) => { const text = l.replace('%', String(Math.round(now * 100)).padStart(3, '0')), n = calm ? text.length : Math.floor((s - i * .16) * 34); let o = ''; for (let j = 0; j < Math.min(text.length, Math.max(0, n)); j++) o += text[j] === ' ' || j < n - 7 ? text[j] : pick(); if (rows[i].textContent !== o) rows[i].textContent = o })
  }
  id = requestAnimationFrame(tick)
  return { end() { to = now = 1 }, stop() { live = false; cancelAnimationFrame(id) } }
}
