import { SITE, WEB } from './site.js'
import { RECORDS, CATEGORIES, MAIN } from './archive.js'
import { NOTES, journalPage } from './journals.js'
import { createScramble } from './scramble.js'

// The field device: a reader over the live shore. It owns all input while it is open.
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n }
const link = (label, href, cls) => { const a = el('a', cls, `${label} ↗`); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a }
const button = (label, fn, cls, name) => { const b = el('button', cls, label); b.type = 'button'; if (name) b.setAttribute('aria-label', name); b.onclick = fn; return b }

// The website itself, shown live in the panel. Its phone layout fits the narrow panel and its tablet layout the wide one, so nothing has to be kept twice.
// Where a live page cannot be shown (no network, or a preview that blocks other sites) the built-in pages below take over.
const LIVE = { xuno: '/xuno', photography: '/photography', architecture: '/architecture', artworks: '/art', about: '/about' }
let live = null
// With nothing chosen it is the landing page of the portfolio, where all the work can be reached.
const liveUrl = v => live === false || v.note || v.log ? null : v.record ? RECORDS[v.record].url : v.category ? LIVE[v.category] ? SITE + LIVE[v.category] : null : WEB

export function createDevice({ root, onOpen, onClose, onResize, log }) {
  const shell = el('aside', 'device'); shell.hidden = true; shell.setAttribute('role', 'dialog'); shell.setAttribute('aria-label', 'Tablet'); shell.tabIndex = -1
  const handle = el('div', 'handle'), bar = el('div', 'bar'), page = el('div', 'page'), foot = el('div', 'foot')
  page.tabIndex = 0; shell.append(handle, bar, page, foot, el('i', 'corners')); root.append(shell)
  const back = button('←', () => up(), 'back', 'Back'), crumb = el('span', 'crumb'), size = button('Expand', () => setWide(!wide), 'size'), shut = button('Close', () => close(), 'shut', 'Close')
  if (!matchMedia('(pointer: coarse)').matches) shut.append(el('kbd', '', 'E')); bar.append(back, crumb, size, shut)
  const narrow = matchMedia('(max-width: 760px)')
  let wide = false, view = null, last = null, from = null, hiding = 0
  const places = new Map() // scroll position of every page already visited
  const key = v => v.log ? 'log' : v.note ? `n/${v.note}` : v.record ? `r/${v.record}` : v.category ? `c/${v.category}` : 'index'

  // Keep the paragraph or picture being read in place when the width changes.
  const anchor = () => { const top = page.getBoundingClientRect().top; const n = [...page.querySelectorAll('h2, h3, p, figure')].find(q => q.getBoundingClientRect().bottom > top + 24); return n && { n, y: n.getBoundingClientRect().top - top } }
  function setWide(v) {
    const a = anchor(); wide = v; shell.classList.toggle('wide', wide); size.textContent = wide ? 'Compact' : 'Expand'; onResize(width())
    if (a) page.scrollTop += a.n.getBoundingClientRect().top - page.getBoundingClientRect().top - a.y
  }
  // Where the page is going to be, for whatever carries it there. The same sizes are in style.css.
  const berth = () => shell.classList.contains('up') ? { x: shell.offsetLeft, y: narrow.matches ? at_ : shell.offsetTop, w: shell.offsetWidth, h: shell.offsetHeight } : narrow.matches ? { x: 0, y: innerHeight * .32, w: innerWidth, h: innerHeight * .68 } : (w => ({ x: innerWidth - 20 - w, y: 20, w, h: innerHeight - 40 }))(Math.max(400, Math.min(680, innerWidth * .334)))
  const width = () => shell.hidden || narrow.matches ? 0 : shell.offsetWidth + 20

  const figure = (im, group, i, lead) => {
    const f = el('figure', lead ? 'lead' : ''), b = button('', () => look(group, i, b), 'pic', `Enlarge: ${im.caption}`), p = el('img')
    p.src = im.src; p.alt = im.alt; p.width = im.w; p.height = im.h; p.loading = lead ? 'eager' : 'lazy'; p.decoding = 'async'; b.append(p); f.append(b, el('figcaption', '', im.caption)); return f
  }
  const facts = list => { const d = el('dl'); for (const [a, b] of list) d.append(el('dt', '', a), el('dd', '', b)); return d }
  const body = (list, start = []) => {
    const out = [], group = [...start, ...list.flatMap(b => b.images || [])]
    for (const b of list) {
      if (b.h) { const h = el('h3', '', b.h); if (b.id) h.id = `part-${b.id}`; out.push(h) }
      if (b.p) out.push(el('p', 'text', b.p))
      if (b.images) { const g = el('div', b.images.length > 1 ? 'grid' : 'single'); b.images.forEach(im => g.append(figure(im, group, group.indexOf(im)))); out.push(g) }
    }
    return out
  }
  const card = id => {
    const r = RECORDS[id], c = button('', () => show({ record: id }), 'card'), p = el('img'); p.src = `archive/${r.cover}-s.webp`; p.alt = ''; p.width = p.height = 360; p.loading = 'lazy'
    const m = el('span', 'meta'); m.append(el('span', '', r.kind), el('span', '', r.year)); c.append(p, m, el('strong', '', r.title)); return c
  }

  const frame = el('iframe', 'site'), wait = el('div', 'wait'), shield = el('div', 'shield'); wait.setAttribute('role', 'status'); frame.title = 'Glen Ang, website'; frame.name = 'shoreline-tablet' /* the website knows this name: its front page then leads to the portfolio instead of a game inside the game */; frame.referrerPolicy = 'strict-origin-when-cross-origin'; frame.allow = 'fullscreen'; let timer = 0
  const noLive = () => { if (live === true) return; live = false; clearTimeout(timer); if (view && page.classList.contains('live')) show(view) }
  addEventListener('securitypolicyviolation', e => { if (/frame|child|default/.test(e.effectiveDirective || e.violatedDirective) && String(e.blockedURI).includes('framer')) { live = false; clearTimeout(timer); if (view && page.classList.contains('live')) show(view) } })
  frame.addEventListener('load', () => { if (!frame.src || live === false) return; clearTimeout(timer); typed?.end(); setTimeout(() => { if (live !== false) { live = true; page.classList.add('ready'); setTimeout(() => { if (page.classList.contains('ready')) stopTyping() }, 600) } }, 200) })
  // While the website comes in there is only typed text.
  let typed = null; const stopTyping = () => { typed?.stop(); typed = null }
  const typing = name => { stopTyping(); const say = el('span', 'say', `Loading ${name}`), text = el('div', 'type'); text.setAttribute('aria-hidden', 'true'); wait.replaceChildren(say, text); typed = createScramble(text, ['Shorelines Tablet', `> ${name}`, 'Linking to Website', '% / 100'], { calm: matchMedia('(prefers-reduced-motion: reduce)').matches }) }
  // Asked once, the first time a live page is wanted: can the website be reached from here at all?
  let asked = false; const reach = () => { if (asked) return; asked = true; fetch(SITE, { mode: 'no-cors' }).catch(() => { live = false; clearTimeout(timer); if (view && page.classList.contains('live')) show(view) }) }
  // Keys belong to the page while the pointer is on it, and to the shore again as soon as it leaves.
  shell.addEventListener('pointerleave', () => { if (document.activeElement === frame) shell.focus({ preventScroll: true }) })

  function show(v, keep) {
    const url = liveUrl(v); page.classList.toggle('live', !!url); page.classList.toggle('paper', !!v.note); shell.classList.toggle('lit', !!v.log); if (!url) { page.classList.remove('ready'); stopTyping() }
    if (view) places.set(key(view), page.scrollTop)
    // A page of the website that is still here is kept as it is, so opening it again is immediate.
    const same = url && frame.src === url && frame.parentNode === page; view = v; last = v; if (!same) page.textContent = ''; foot.textContent = ''
    if (url) {
      const r = v.record && RECORDS[v.record]; crumb.hidden = false; crumb.textContent = r ? r.title : v.category ? CATEGORIES[v.category].title : 'Portfolio'; back.hidden = !r && !v.category; back.textContent = r ? '← Architecture' : '← Portfolio'; back.setAttribute('aria-label', r ? 'Back to Architecture' : 'Back to the portfolio')
      if (!same) { page.classList.remove('ready'); typing(crumb.textContent); frame.src = url } reach(); if (!same) page.append(wait, frame, shield); foot.append(link('Open the Website', url, 'act')); foot.hidden = false; clearTimeout(timer); if (live === null) timer = setTimeout(noLive, 8000); return
    }
    if (v.log) {
      crumb.hidden = false; crumb.textContent = 'Survey Log'; back.hidden = true; page.append(log())
    } else if (v.note) {
      crumb.hidden = false; crumb.textContent = 'Field Journal'; back.hidden = true; page.append(journalPage(v.note))
    } else if (v.record) {
      const r = RECORDS[v.record], ids = CATEGORIES.architecture.list, next = ids[ids.indexOf(v.record) + 1]
      crumb.textContent = 'Architecture'; back.hidden = false; back.textContent = '← Architecture'; back.setAttribute('aria-label', 'Back to Architecture')
      const h = el('header'); h.append(el('p', 'mono', `${r.kind} · ${r.year}`), el('h2', '', r.title), el('p', 'sub', r.subtitle)); page.append(h)
      page.append(figure(r.lead, [r.lead, ...r.body.flatMap(b => b.images || [])], 0, true), facts(r.facts), ...body(r.body, [r.lead]))
      foot.append(link('Full Project', r.url, 'act')); if (next) foot.append(button('Next Project →', () => show({ record: next }), 'act'))
      crumb.hidden = true
    } else if (v.category) {
      const c = CATEGORIES[v.category]; crumb.hidden = false; crumb.textContent = c.title; back.hidden = false; back.textContent = '← Overview'; back.setAttribute('aria-label', 'Back to the overview')
      const h = el('header'); h.append(el('h2', '', c.title), el('p', 'sub', c.intro)); page.append(h)
      if (c.list) { const g = el('div', 'cards'); c.list.forEach(id => g.append(card(id))); page.append(g) }
      if (c.body) page.append(...body(c.body)); if (c.facts) page.append(facts(c.facts)); if (c.soon) page.append(el('p', 'soon', c.soon))
      if (c.links) for (const [a, b] of c.links) foot.append(link(a, b, 'act')); if (c.url) foot.append(link(c.action, c.url, 'act'))
    } else {
      crumb.hidden = false; crumb.textContent = 'Overview'; back.hidden = true
      const h = el('header'); h.append(el('h2', '', 'Glen Ang'), el('p', 'sub', 'Architecture, art and creative technology, Singapore. Selected work first, then every collection.')); page.append(h)
      const main = el('div', 'cards main'); MAIN.forEach(id => main.append(card(id))); page.append(main)
      const g = el('div', 'index')
      for (const [id, c] of Object.entries(CATEGORIES)) {
        if (c.hidden) continue
        const b = button('', () => show({ category: id }), 'row'), t = el('span'), th = el('span', 'thumbs'); t.append(el('strong', '', c.title), el('span', 'mono', c.list ? `${c.list.length} Projects` : c.soon ? 'In Preparation' : c.intro))
        ;(c.list || []).slice(0, 4).forEach(r => { const p = el('img'); p.src = `archive/${RECORDS[r].cover}-s.webp`; p.alt = ''; p.width = p.height = 360; th.append(p) }); b.append(t, th); g.append(b)
      }
      page.append(g)
    }
    foot.hidden = !foot.childElementCount
    page.scrollTop = keep ? places.get(key(v)) || 0 : 0
    if (v.part) { const n = page.querySelector(`#part-${v.part}`); if (n) { const go = () => { page.scrollTop = n.offsetTop - 14 }; go(); page.querySelector('.lead img')?.addEventListener('load', go, { once: true }) } }
  }
  function up() { if (view.record) show({ category: 'architecture' }, true); else if (view.category) show({}, true) }

  function open(target) {
    clearTimeout(hiding); from = document.activeElement
    const v = target === undefined ? last || {} : parse(target), again = target === undefined && last
    if (shell.hidden) { shell.hidden = false; shell.offsetWidth }
    shell.classList.remove('away'); if (narrow.matches) settle('half', false)
    show(v, again); if (v.record && !liveUrl(v) && !narrow.matches && innerWidth > 1100 && !wide && target !== undefined) setWide(true)
    shell.classList.add('up'); onOpen(width()); shell.focus({ preventScroll: true })
  }
  const parse = t => { if (t === 'log') return { log: true }; if (t.startsWith('note:')) return { note: t.slice(5) }; const [id, part] = t.split('#'); return RECORDS[id] ? { record: id, part } : CATEGORIES[id] ? { category: id } : {} }
  function close() {
    if (shell.hidden || !shell.classList.contains('up')) return
    places.set(key(view), page.scrollTop); if (narrow.matches) { shell.classList.add('away'); put(innerHeight + 30, true) } shell.classList.remove('up', 'full'); onClose()
    hiding = setTimeout(() => { shell.hidden = true; shell.classList.remove('away') }, narrow.matches ? 480 : 380); from?.focus?.({ preventScroll: true })
  }

  // On a phone the panel is a sheet that follows the finger, the way sheets on a phone do. It rests half open or full, and pulled down it goes away.
  // Half open, a swipe anywhere on it pulls it up. Full, the page scrolls, and pulling down by the top bar, or by a page that is already at its top, brings it back down.
  let at_ = 0, drag = null, moved = false; const rest = k => k === 'full' ? 10 : k === 'half' ? innerHeight * .32 : innerHeight + 30
  const put = (y, glide) => { at_ = y; shell.classList.toggle('held', !glide); shell.style.setProperty('--y', `${y.toFixed(1)}px`) }
  function settle(k, glide = true) { if (k === 'shut') return close(); shell.classList.toggle('full', k === 'full'); put(rest(k), glide) }
  const full = () => shell.classList.contains('full'), zone = t => handle.contains(t) || bar.contains(t) ? 'bar' : page.contains(t) ? 'page' : null
  const begin = (y, target, now) => { moved = false; const z = narrow.matches && shell.classList.contains('up') && zone(target); drag = z ? { z, y0: y, y, now, v: 0, from: at_, live: false, top: page.scrollTop <= 0 } : null }
  const pull = (y, now, e) => {
    const d = drag; if (!d) return; const dy = y - d.y0
    if (!d.live) { if (Math.abs(dy) < 6) return; if (d.z === 'page' && full() && !(dy > 0 && d.top && page.scrollTop <= 0)) { drag = null; return } d.live = moved = true; d.y0 = y }
    if (e.cancelable) e.preventDefault(); d.v = d.v * .6 + (y - d.y) / Math.max(1, now - d.now) * .4; d.y = y; d.now = now
    const p = d.from + y - d.y0, top = rest('full'); put(p < top ? top - (top - p) * .18 : p, false)
  }
  const let_ = now => {
    const d = drag; drag = null; if (!d?.live) return; const v = now - d.now > 90 ? 0 : d.v, list = ['full', 'half', 'shut']
    // A flick goes one stop in its direction, a slow drag to whichever stop is nearest, a hard pull from the top all the way out.
    if (v < -.35) return settle('full'); if (v > .35) return settle(d.from < rest('half') - 40 && v < 1.6 && at_ < rest('half') ? 'half' : 'shut')
    settle(list.reduce((a, b) => Math.abs(rest(b) - at_) < Math.abs(rest(a) - at_) ? b : a))
  }
  shell.addEventListener('touchstart', e => { if (e.touches.length === 1) begin(e.touches[0].clientY, e.target, e.timeStamp); else drag = null }, { passive: true })
  shell.addEventListener('touchmove', e => pull(e.touches[0].clientY, e.timeStamp, e), { passive: false })
  for (const k of ['touchend', 'touchcancel']) shell.addEventListener(k, e => let_(e.timeStamp))
  shell.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button || !narrow.matches) return; begin(e.clientY, e.target, e.timeStamp); const go = q => pull(q.clientY, q.timeStamp, q), end = q => { removeEventListener('pointermove', go); let_(q.timeStamp) }; addEventListener('pointermove', go); addEventListener('pointerup', end, { once: true }) })
  shell.addEventListener('click', e => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault() } }, true)
  handle.addEventListener('click', () => settle(full() ? 'half' : 'full')); shield.addEventListener('click', () => settle('full'))
  narrow.addEventListener('change', () => { if (shell.classList.contains('up')) settle(full() ? 'full' : 'half', false) })

  // Pictures at full size, with zoom up to three times.
  const box = el('div', 'viewer'); box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Image'); box.tabIndex = -1
  const stage = el('div', 'stage'), pic = el('img'), cap = el('p', 'mono'), tools = el('div', 'tools'); pic.draggable = false; stage.append(pic)
  const zoomed = el('span', 'mono')
  tools.append(button('←', () => step(-1), '', 'Previous image'), button('−', () => zoom(z / 1.4), '', 'Zoom out'), zoomed, button('+', () => zoom(z * 1.4), '', 'Zoom in'), button('Fit', () => zoom(1)), button('→', () => step(1), '', 'Next image'), button('×', () => unlook(), '', 'Close image'))
  box.append(stage, cap, tools); root.append(box)
  let group = [], at = 0, z = 1, px = 0, py = 0, source = null; const touch = new Map(); let gap = 0
  const place = () => { const w = stage.clientWidth * (z - 1) / 2 + 40 * (z > 1), h = stage.clientHeight * (z - 1) / 2 + 40 * (z > 1); px = Math.max(-w, Math.min(w, px)); py = Math.max(-h, Math.min(h, py)); pic.style.transform = `translate(${px}px, ${py}px) scale(${z})`; zoomed.textContent = z < 1.02 ? 'Fit' : `${z.toFixed(1)}×` }
  const zoom = v => { const n = Math.max(1, Math.min(3, v)); px *= n / z; py *= n / z; z = n; if (z === 1) px = py = 0; place() }
  const step = d => { at = (at + d + group.length) % group.length; const im = group[at]; pic.src = im.src; pic.alt = im.alt; cap.textContent = `${im.caption}  ${at + 1}/${group.length}`; z = 1; px = py = 0; place() }
  function look(g, i, b) { group = g; at = i; source = b; box.hidden = false; step(0); box.focus({ preventScroll: true }) }
  function unlook() { box.hidden = true; source?.focus({ preventScroll: true }); source?.scrollIntoView({ block: 'nearest' }) }
  stage.addEventListener('wheel', e => { e.preventDefault(); zoom(z * Math.exp(-e.deltaY * .002)) }, { passive: false })
  stage.addEventListener('dblclick', () => zoom(z > 1.1 ? 1 : 2.2))
  stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); touch.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX }); gap = 0 })
  stage.addEventListener('pointermove', e => {
    const p = touch.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY
    if (touch.size === 2) { const [a, b] = [...touch.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (gap) zoom(z * d / gap); gap = d; p.sx = null } else if (z > 1) { px += dx; py += dy; place() }
  })
  const lift = e => { const p = touch.get(e.pointerId); touch.delete(e.pointerId); if (e.type === 'pointerup' && p?.sx != null && z === 1 && Math.abs(e.clientX - p.sx) > 50) step(e.clientX < p.sx ? 1 : -1) }
  stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift)

  // The topmost layer hears the keyboard first, and nothing reaches the robot.
  addEventListener('keydown', e => {
    const up = shell.classList.contains('up'); if (!up) return
    if (e.key === 'Escape' || (e.key.toLowerCase() === 'e' && !e.repeat && !e.ctrlKey && !e.metaKey)) { box.hidden ? close() : unlook(); e.preventDefault() } else if (!box.hidden) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); if (e.key === '+' || e.key === '=') zoom(z * 1.4); if (e.key === '-') zoom(z / 1.4) }
    if (e.key === 'Tab') {
      const f = [...(box.hidden ? shell : box).querySelectorAll('button, a, [tabindex="0"]')].filter(n => !n.hidden && n.offsetParent); if (!f.length) return
      const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { f[e.shiftKey ? f.length - 1 : 0].focus(); e.preventDefault() }
    }
    e.stopImmediatePropagation()
  }, true)
  addEventListener('resize', () => { if (shell.hidden) return; onResize(width()); if (narrow.matches && shell.classList.contains('up') && !drag) put(rest(full() ? 'full' : 'half'), false) })
  return { open, close, place: berth, get isOpen() { return shell.classList.contains('up') } }
}
