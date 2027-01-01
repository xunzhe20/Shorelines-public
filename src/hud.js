import { cap } from './words.js'
// What sits on the glass over the world: the list of controls, the phone's joystick and buttons, and the viewfinder.
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }

// Everything that can be done, listed in full from the start. It stays open or folded, whichever the visitor chose last during the walk.
export function createControls(root, touch) {
  const panel = el('section', 'controls'), list = el('dl'), fold = el('button', 'fold'); fold.type = 'button'; list.tabIndex = 0; panel.append(list, fold); root.append(panel)
  const rows = (touch
    ? [[['Joystick'], 'Walk'], [['To the Rim'], 'Run'], [['Drag'], 'Look around'], [['Tap a Label'], 'Interact']]
    : [[['W', 'A', 'S', 'D'], 'Move'], [['Mouse'], 'Look around'], [['Shift'], 'Run'], [['Space'], 'Jump'], [['X'], 'Crouch'], [['E'], 'Interact'], [['C'], 'Camera (Scroll to Zoom)'], [['M'], 'Map and places'], [['J'], 'Achievements'], [['L'], 'Time of day'], [['U'], 'Sound'], [['T'], 'Turn the tide'], [['R'], 'Return to start'], [['H'], 'Hide everything'], [['Esc'], 'Free the mouse']]).map(([k, t]) => [k, cap(t)])
  for (const [keys, what] of rows) { const row = el('div'), dt = el('dt'); keys.forEach(k => dt.append(touch ? el('span', '', k) : el('kbd', '', k))); row.append(dt, el('dd', '', what)); list.append(row) }
  // On a phone it starts folded: a small tab in the corner, out of the way of both thumbs.
  let open = !touch; const draw = () => { list.hidden = !open; panel.classList.toggle('open', open); if (touch) fold.textContent = open ? 'Close' : 'Controls'; else { fold.textContent = open ? 'Minimise Controls' : 'Controls'; fold.append(el('kbd', '', 'K')) } fold.setAttribute('aria-expanded', open) }
  fold.onclick = () => { open = !open; draw(); fold.blur() }; if (touch) { panel.classList.add('touch'); list.classList.add('glass'); fold.classList.add('glass', 'help') } draw()
  return { get open() { return open }, toggle: () => fold.click(), fold() { if (open) { open = false; draw() } } }
}

// A survey map drawn from the real ground: contour lines, the shore, every place and whoever is walking. Land is a lighter shade, water a darker one.
export function createMap(root, terrain, edge, places, small = () => false) {
  const X0 = -21, Z0 = -28, W = 50, H = 50, box = el('div', 'map glass'), c = el('canvas'), k = Math.min(3, Math.max(2, devicePixelRatio || 1)); let S = 260, slim = false; const at = (x, z) => [(x - X0) / W * S, (z - Z0) / H * S]; box.append(c); root.append(box); let base = null
  const line = (g, h, level, n) => { g.beginPath(); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = h[j * (n + 1) + i] - level, b = h[j * (n + 1) + i + 1] - level, d = h[(j + 1) * (n + 1) + i] - level, e = h[(j + 1) * (n + 1) + i + 1] - level, q = S / n, p = []; if (a * b < 0) p.push([i + a / (a - b), j]); if (b * e < 0) p.push([i + 1, j + b / (b - e)]); if (d * e < 0) p.push([i + d / (d - e), j + 1]); if (a * d < 0) p.push([i, j + a / (a - d)]); for (let m = 0; m + 1 < p.length; m += 2) { g.moveTo(p[m][0] * q, p[m][1] * q); g.lineTo(p[m + 1][0] * q, p[m + 1][1] * q) } } g.stroke() }
  const draw = () => {
    slim = small(); S = slim ? 146 : 260; box.classList.toggle('slim', slim); c.width = c.height = S * k; c.style.width = c.style.height = `${S}px`
    base = document.createElement('canvas'); base.width = base.height = S * k; const g = base.getContext('2d'), n = 100, h = []
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) h.push(terrain.heightAt(X0 + W * i / n, Z0 + H * j / n))
    { const m = S * k, im = g.createImageData(m, m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const d = terrain.heightAt(X0 + W * (i + .5) / m, Z0 + H * (j + .5) / m) - .013, t = Math.max(0, Math.min(1, d / .03 + .5)), o = (j * m + i) * 4; im.data[o] = 28 + 227 * t; im.data[o + 1] = 32 + 216 * t; im.data[o + 2] = 48 + 190 * t; im.data[o + 3] = 46 - 28 * t } g.putImageData(im, 0, 0) }
    g.scale(k, k); g.lineWidth = slim ? .5 : .7; g.strokeStyle = '#ffffff30'; for (const l of [-.6, -.35, .35, .6, .85, 1.1, 1.35, 1.6]) line(g, h, l + .013, n); g.lineWidth = slim ? 1 : 1.3; g.strokeStyle = '#ffffffb8'; line(g, h, .013, n)
    g.setLineDash([2, 4]); g.lineWidth = 1; g.strokeStyle = '#ffffff70'; g.beginPath(); edge.poly.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](...at(x, z))); g.closePath(); g.stroke(); g.setLineDash([])
    const f = slim ? 9 : 12, r = slim ? 2.2 : 3; g.font = `500 ${f}px "Geist Sans", sans-serif`; g.textBaseline = 'middle'; g.lineJoin = 'round'
    // A name goes to the right of its point, or wherever else it has room without touching another one.
    const taken = places.map(p => { const [x, y] = at(p.at[0], -p.at[1]); return [x - r - 1, y - r - 1, x + r + 1, y + r + 1] })
    for (const p of places) {
      const [x, y] = at(p.at[0], -p.at[1]), w = g.measureText(p.place).width, a = f * .62, spots = [[x + r + 4, y], [x - r - 4 - w, y], [x - w / 2, y - r - a - 2], [x - w / 2, y + r + a + 2], [x + r + 1, y - a - 2], [x + r + 1, y + a + 2], [x - r - 1 - w, y + a + 2]], box_ = ([u, v]) => [u, v - a, u + w, v + a]
      const free = spots.find(q => { const b = box_(q); return b[0] > 2 && b[2] < S - 2 && b[1] > 2 && b[3] < S - 2 && !taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]) }) || spots[0]; taken.push(box_(free))
      g.strokeStyle = '#2f283666'; g.lineWidth = slim ? 1.8 : 2.2; g.strokeText(p.place, ...free); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.fill(); g.fillText(p.place, ...free)
    }
  }
  addEventListener('resize', () => { if (base && small() !== slim) draw() })
  return { box, show(v) { box.classList.toggle('on', v); document.body.classList.toggle('mapping', v); if (v && !base) draw() }, update(pos, yaw) {
    if (!base) return; const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.drawImage(base, 0, 0); g.scale(k, k); const [x, y] = at(pos.x, pos.z), z = slim ? .72 : 1; g.translate(x, y); g.rotate(-yaw); g.scale(z, z)
    g.fillStyle = '#f0b072'; g.strokeStyle = '#2f2836b8'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(0, 3); g.lineTo(-5, 6); g.closePath(); g.stroke(); g.fill()
  } }
}

// Joystick on the left, jump on the right. Each has its own finger, so looking around still works at the same time.
export function createTouch(root, { stick, jump, duck }) {
  const pad = el('div', 'pad glass'), knob = el('i'), hop = el('button', 'round glass hop', 'Jump'); pad.append(knob); pad.setAttribute('aria-label', 'Joystick: drag to walk'); const dip = el('button', 'round glass dip', 'Crouch'); hop.type = dip.type = 'button'
  let id = null, cx = 0, cy = 0; const R = 46
  const move = e => { if (e.pointerId !== id) return; let x = e.clientX - cx, y = e.clientY - cy; const d = Math.hypot(x, y), k = d > R ? R / d : 1; x *= k; y *= k; knob.style.transform = `translate(${x}px, ${y}px)`; pad.classList.toggle('run', d >= R * .93); stick(x / R, -y / R) }
  const end = e => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; pad.classList.remove('held', 'run'); stick(0, 0) }
  pad.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { pad.setPointerCapture(id) } catch {} const r = pad.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; pad.classList.add('held'); move(e); e.preventDefault() })
  pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('lostpointercapture', end)
  hop.addEventListener('pointerdown', e => { jump(); e.preventDefault() }); dip.addEventListener('pointerdown', e => { duck(); e.preventDefault() })
  root.append(pad, hop, dip)
}

// The prompt beside whatever is in reach. E does it; where a thing offers two, holding E does the other one.
export function createPrompt(root, { open, use, hold, touch }) {
  const box = el('div', 'prompt'), marks = el('div', 'marks'), lines = el('div', 'lines'); marks.append(el('i'), el('i')); box.append(marks, lines)
  const row = fn => { const b = el('button', 'glass'); b.type = 'button'; b.tabIndex = -1; if (!touch) b.append(el('kbd', '', 'E')); const s = el('span'); b.append(s); b.onclick = fn; lines.append(b); return { b, s, k: b.querySelector('kbd') } }
  const f = row(use), e = row(open); f.b.addEventListener('pointerdown', () => { hold?.(true); addEventListener('pointerup', () => hold?.(false), { once: true }); addEventListener('pointercancel', () => hold?.(false), { once: true }) }); root.append(box); let shown = ''
  return { box,
    set(t) {
      const key = t ? `${t.label || ''}|${t.use || ''}` : ''; if (key === shown) return; shown = key
      box.classList.toggle('on', !!t); if (!t) { e.b.tabIndex = f.b.tabIndex = -1; return }
      e.b.hidden = !t.label; f.b.hidden = !t.use; e.s.textContent = cap(t.label); f.s.textContent = cap(t.use); { const both = t.label && t.use, first = t.first === 'open' ? e : f; if (e.k) { e.k.textContent = both && first !== e ? 'Hold E' : 'E'; f.k.textContent = both && first !== f ? 'Hold E' : 'E' } lines.classList.toggle('flip', !!both && first === e) } e.b.tabIndex = t.label ? 0 : -1; f.b.tabIndex = t.use ? 0 : -1
    },
    // On a narrow display the words sit under the mark and stay clear of both edges.
    at(x, y, side) { const slim = innerWidth < 760; box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; box.classList.toggle('left', side && !slim); box.classList.toggle('under', slim); if (slim) { const half = lines.offsetWidth / 2 + 12; lines.style.setProperty('--shift', `${(Math.min(innerWidth - half, Math.max(half, x)) - x).toFixed(1)}px`) } }
  }
}

export function createViewfinder(root, leave, slide) {
  const box = el('div', 'finder'), read = el('p', 'read'), out = el('button', 'glass', 'Put the Camera Away'); out.type = 'button'; out.onclick = leave
  for (let i = 0; i < 4; i++) box.append(el('i')); box.append(el('b'), read, out); const zoom = slide && Object.assign(el('input', 'zoom'), { type: 'range', min: 0, max: 100, step: .5 }); if (zoom) { zoom.setAttribute('aria-label', 'Zoom'); zoom.oninput = () => slide(16 * (135 / 16) ** (zoom.value / 100)); box.append(zoom) } box.hidden = true; root.append(box)
  return { show(v) { box.hidden = !v }, framed(v) { box.classList.toggle('framed', v) }, lens(mm, touch) { read.textContent = `${Math.round(mm)} mm${touch ? '' : '   Scroll to Zoom'}`; if (zoom && document.activeElement !== zoom) zoom.value = Math.log(mm / 16) / Math.log(135 / 16) * 100 } }
}
