import { createScramble } from './scramble.js'
import { OLD } from './found.js'

// What the robot dog brings back: a frame from its own lens for every repair it checks, and for whatever else it stopped to look at.
// It writes short and exact. It does not guess, and it is not sure what counts as important. The field journals are the other half of this.
// `eye` and `aim` are where the lens is and what it points at, in metres. Repairs are photographed live, in the light of the moment. The rest are kept in public/log.
export const CHECKS = {
  corner: { title: 'The Fitted Corner', type: 'Printed Clay, Two Clips', eye: [11.5, 1.0, -6.24], aim: [12.9, .92, -6.5], fov: 44, text: ['Red block, seaward side. It was printed to fill a gap. It still fits the gap.', 'Two new barnacles on the lower edge. Counted them twice. Two.'], facts: [['Moved', '0.0 mm'], ['Living on It', 'Grass, one vine, two barnacles'], ['Verdict', 'Holding']] },
  stair: { title: 'The Lower Stair', type: 'Printed Clay Against Old Stone', eye: [9.98, .9, -6.91], aim: [10.86, .86, -9.78], fov: 50, text: ['The red side piece keeps the stair from leaning. Algae has reached its second rib.', 'Something moved in the dark part underneath. I did not put the light in. It was there first.'], facts: [['Moved', '0.4 mm'], ['Living on It', 'Algae, ferns, one unknown'], ['Verdict', 'Holding. Look again soon.']] },
  rail: { title: 'The Tide Post', type: 'Painted Post, Read by Eye', eye: [7.62, .9, -1.09], aim: [9.9, .64, -8.55], fov: 21, text: ['The wet mark is one line higher than in the first week.', 'The steps next to it are sound. There used to be one more step. It is under sand now, so I count it as resting.'], facts: [['Moved', 'Post no. Water yes.'], ['Living on It', 'Weed, up to the third line'], ['Verdict', 'Keep reading']] },
  arch: { title: 'The Arch', type: 'Old Stone, Not Printed', eye: [6.66, .9, -2.85], aim: [12.1, 1.75, -8.2], fov: 50, text: ['Too tall for one frame from close by. Walked back until it fitted.', 'The crack on the left has not grown. Small birds go through the opening all evening. The red chair was empty. It is a good chair.'], facts: [['Moved', '0.1 mm'], ['Living on It', 'Birds, ferns, one tree'], ['Verdict', 'Holding']] }
}
export const FRAMES = [
  { id: 'heron', title: 'Tall White Bird', type: 'Not on the List', text: ['Took it for a post. The post caught a fish.', 'Stood still for fourteen minutes. So did I. It won.'] },
  { id: 'sea', title: 'Too Far to Read', type: 'Not on the List', text: ['Standing stone, past the end of my range. No path to it that stays dry.', 'Nothing to measure from here. Stayed forty minutes.'] },
  { id: 'cat', title: 'Small Tiger', type: 'Not on the List', text: ['Will not be scanned. Turns its back each time the light reaches it.', 'It sleeps on my charging plate because the plate is warm. I wait.'] },
  { id: 'stair', title: 'The Lower Stair', type: 'Repair Check, High Water', text: ['Came at the wrong time. The stair was under water.', 'Took the frame anyway. It looks finished like this.'] },
  { id: 'lights', title: 'Unknown Lights', type: 'Not on the List', text: ['Small lights at the edge of the trees. No heat. No pattern I can find.', 'Came back the next night to check. Unknown lights.'] },
  { id: 'otter', title: 'Wet Stone', type: 'Not on the List', text: ['Correction: otter.'] },
  { id: 'dog', title: 'Other Dog', type: 'Not on the List', text: ['Four legs, same as me. No charging plate that I know of.', 'It brought me a ball. I do not have the part for that.'] }
]
const VISITOR = { id: 'you', title: 'Visitor', type: 'Just Now', text: ['Two legs. Stopped when I stopped.', 'No repairs needed.'] }

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n }
const W = 720, H = 480, blank = () => Object.assign(document.createElement('canvas'), { width: W, height: H })
// The same view as its light reads it: a field of points, dense where something has an edge.
function points(photo) {
  const c = blank(), g = c.getContext('2d'), s = 5, w = W / s, h = H / s, t = Object.assign(document.createElement('canvas'), { width: w, height: h }), k = t.getContext('2d', { willReadFrequently: true })
  g.fillStyle = '#0c1112'; g.fillRect(0, 0, W, H); k.drawImage(photo, 0, 0, w, h); let d; try { d = k.getImageData(0, 0, w, h).data } catch { return c }
  const l = new Float32Array(w * h); for (let i = 0; i < l.length; i++) l[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255
  const sorted = [...l].sort((a, b) => a - b), lo = sorted[l.length * .02 | 0], span = Math.max(.05, sorted[l.length * .97 | 0] - lo), at = (x, y) => Math.max(0, Math.min(1, (l[Math.min(h - 1, y) * w + Math.min(w - 1, x)] - lo) / span)), mix = (a, b, k) => (a + (b - a) * k) | 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = at(x, y), e = Math.min(1, Math.max(0, (Math.abs(v - at(x + 1, y)) + Math.abs(v - at(x, y + 1))) * 3 - .15)), r = .8 + v * 2.1 + e * 1.4; g.fillStyle = `rgba(255,${mix(118, 226, Math.max(e, v * v * .7))},${mix(44, 178, Math.max(e, v * v * .6))},${(.22 + v * .5 + e * .3).toFixed(2)})`; g.fillRect(x * s + (y % 2) * 2.5, y * s, r, r) }
  return c
}

// `now` says how things stand: { stage, ago, next, battery, light, tide }. `live(id)` takes a picture with the robot's lens this very moment.
export function logPage({ now, live, calm }) {
  const box = el('div', 'log'), eye = el('div', 'eye'), view = blank(), g = view.getContext('2d'), stamp = el('p', 'stamp'), swap = el('button', 'swap', 'Show Scan'), words = el('div', 'words'), strip = el('div', 'strip'), pics = {}, got = {}; swap.type = 'button'; view.setAttribute('role', 'img')
  const boot = el('div', 'boot'); boot.setAttribute('aria-hidden', 'true'); eye.append(view, el('i', 'sight'), stamp, swap, boot)
  const check = { ...CHECKS[now.stage], id: 'check' }, asked = (now.asked || []).map((q, i) => ({ ...q, id: `asked${i}`, live: true })), old = now.old ? OLD.map((f, i) => ({ ...f, id: `old${i}`, src: `old/${f.id}.webp`, stamp: `Frame ${i + 1} of 5. Date Lost` })) : [], list = [check, ...asked, VISITOR, ...old, ...FRAMES]; let shown = null, scan = false, raf = 0, k = 1, typed = null
  const picture = f => got[f.id] ||= (f.canvas ? Promise.resolve(f.canvas) : f === check || f === VISITOR ? live(f === check ? now.stage : 'visitor') : new Promise(ok => { const im = new Image(); im.onload = () => { const c = blank(); c.getContext('2d').drawImage(im, 0, 0, W, H); ok(c) }; im.onerror = () => ok(blank()); im.src = f.src || `log/${f.id}.webp` })).then(c => pics[f.id] = c)
  // A line of light comes down the picture. Above it the photograph, below it the points; or the other way round.
  const draw = () => { const f = pics[shown.id], p = f.points ||= points(f), y = Math.round(H * k), a = scan ? p : f, b = scan ? f : p; if (y > 0) g.drawImage(a, 0, 0, W, y, 0, 0, W, y); if (y < H) { g.drawImage(b, 0, y, W, H - y, 0, y, W, H - y); const l = g.createLinearGradient(0, y - 60, 0, y); l.addColorStop(0, '#ff7a2a00'); l.addColorStop(1, '#ff8a3a66'); g.fillStyle = l; g.fillRect(0, y - 60, W, 60); g.fillStyle = '#ffd2a0'; g.fillRect(0, y - 1.5, W, 3) } }
  const sweep = (sec, wait = 0) => { cancelAnimationFrame(raf); if (calm) { k = 1; return draw() } const t0 = performance.now() + wait * 1000; k = 0; const go = t => { const q = Math.max(0, Math.min(1, (t - t0) / 1000 / sec)); k = q < .5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2; draw(); if (q < 1 && box.isConnected) raf = requestAnimationFrame(go) }; draw(); raf = requestAnimationFrame(go) }
  async function show(f, first) {
    shown = f; for (const b of strip.children) b.setAttribute('aria-pressed', b.dataset.id === f.id); const facts = el('dl'), rows = f === check ? [['Read', now.ago], ...f.facts, ['Next Visit', now.next]] : []; for (const [a, b] of rows) facts.append(el('dt', '', a), el('dd', '', b))
    words.replaceChildren(el('p', 'kind', f.type), el('h2', '', f.title), ...f.text.map(t => el('p', 'say', t)), ...(rows.length ? [facts] : [])); words.classList.remove('in'); words.offsetWidth; words.classList.add('in')
    stamp.textContent = f.stamp ? f.stamp : f === check || f === VISITOR ? `${now.light}, ${now.tide}` : `Frame ${240 - FRAMES.indexOf(f) * 17}`; view.setAttribute('aria-label', `${f.title}, photographed by the robot dog`)
    scan = false; swap.textContent = 'Show Scan'; await picture(f); if (shown === f) sweep(first ? 1.1 : .7, first ? .55 : 0)
  }
  swap.onclick = () => { if (!shown || !pics[shown.id]) return; scan = !scan; swap.textContent = scan ? 'Show Photo' : 'Show Scan'; sweep(.6) }
  for (const f of list) { const b = el('button'); b.type = 'button'; b.dataset.id = f.id; b.onclick = () => { if (shown !== f) show(f); box.closest('.page')?.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }) }; b.setAttribute('aria-label', f.title); if (f === check || f === VISITOR || f.canvas) { const c = Object.assign(document.createElement('canvas'), { width: 180, height: 120 }); b.append(c); picture(f).then(p => c.getContext('2d').drawImage(p, 0, 0, 180, 120)) } else { const im = el('img'); im.src = f.src || `log/${f.id}.webp`; im.alt = ''; im.width = 180; im.height = 120; im.loading = 'lazy'; b.append(im) } strip.append(b) }
  box.append(eye, words, el('h3', '', 'Kept Frames'), strip, el('p', 'state', `Battery ${now.battery}%. ${now.going}`))
  typed = createScramble(boot, ['Robot Dog', '> Field Memory', 'Reading Last Frame', '% / 100'], { calm }); setTimeout(() => typed.end(), 420); setTimeout(() => { boot.classList.add('off'); typed.stop() }, 900)
  show(check, true); return box
}

// What it makes of something it was asked to look at.
export const ASKED = {
  sky: ['Up', 'Asked For', ['No edge found. No joint. Nothing to hold on to.', 'Took the frame. It is mostly blue.']],
  far: ['The Far Side', 'Asked For', ['Walls, past the end of my light. Same stone as here.', 'If someone is there, they are also looking this way.']],
  sea: ['Water', 'Asked For', ['Would not keep still for the measurement.', 'Average height noted. The average has moved since.']],
  sand: ['Ground', 'Asked For', ['Fine sand, shell, some salt. Two sets of prints. One of them is mine.', 'You wanted this looked at. I have looked at it.']],
  stone: ['Old Stone', 'Asked For', ['Cut by hand, then by water. The water was more patient.', 'No name on it. Gave it a number.']],
  tree: ['Tree', 'Asked For', ['Holds the bank together. Nobody asked it to.', 'Taller than last time.']],
  wood: ['Boards', 'Asked For', ['Repaired in four places. The nails do not match.', 'It carries weight. That is what it is for.']],
  tablet: ['Another Screen', 'Asked For', ['A machine with no legs. It seems content.', 'We looked at each other for a while.']],
  journal: ['Paper Memory', 'Asked For', ['Same places I survey. Different answers.', 'It says I wander. I do not wander. I take the long way.']],
  dog: ['Other Dog', 'Asked For', ['It came closer to look at me looking at it.', 'Frame has some nose in it.']],
  cat: ['Small Tiger', 'Asked For', ['It attacked the light. The light is not hurt.', 'Will not try this again. Will probably try this again.']],
  otter: ['Otter', 'Asked For', ['Confirmed this time. Not a stone.', 'Kept my distance. It kept its fish.']],
  heron: ['Tall White Bird', 'Asked For', ['Still winning at standing still.', 'I have asked for a rematch.']],
  fire: ['Fire', 'Asked For', ['Reading too high. Stepped back.', 'Everyone sits facing it. I have started to as well.']],
  lamp: ['Lamp', 'Asked For', ['Burns less than I do and is liked more.', 'Moths: eleven.']],
  bell: ['Bell', 'Asked For', ['Bronze, one crack, healed. Rings a D.', 'Something answers it. I have not found what.']],
  chair: ['Red Chair', 'Asked For', ['Faces the sea. No reason given.', 'Sat beside it until the light went.']],
  tanks: ['Growth Tanks', 'Asked For', ['It is getting larger. It does not know it is being watched.', 'I did not tell it.']],
  printer: ['Printer', 'Asked For', ['Makes parts for other machines. I was polite.', 'It printed one ring while I stood there.']],
  balloon: ['Balloon', 'Asked For', ['Too high for my light. It waved.', 'Wind, probably.']],
  robot: ['Me', 'Asked For', ['Could not turn round fast enough.']],
  model: ['Small Town', 'Asked For', ['Same walls as the big one, one part in twenty-two. Five floors. The big one has two left.', 'Whoever made this measured well.']],
  old: ['Me, Earlier', 'Asked For', ['Same maker. Same light. It does not answer.', 'I left it a little of my battery.']],
  hut: ['The Hut', 'Asked For', ['Eleven kinds of roof. It is dry inside.', 'My plate is under the canopy next to it. So this is also home.']]
}
