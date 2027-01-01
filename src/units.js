import * as THREE from 'three'
import { patch, U } from './shared.js'
import { cap } from './words.js'

// The survey tablets: one in every place, all part of one system. Each shows what its own section of the portfolio holds and what the other four are doing.
// Pressing one sends its screen across to the right of the display, where the page opens (link.js).
// Where they hang comes from the `unit` empties in blender/stations.blend. The words and pictures are here.
export const STATIONS = [
  { id: 'xuno', name: 'XUNO', line: 'Objects for the Home', inside: ['3D Printing', 'Laser Cutting', 'Prototypes'], open: 'Open XUNO Portfolio' },
  { id: 'photography', name: 'Photography', line: 'Coast, Root and Weather', inside: ['Series in Selection'], open: 'Open Photography Portfolio' },
  { id: 'architecture', name: 'Architecture', line: 'Projects and Research', inside: ['8 Projects', '2022 to 2026', 'Sui Generis II'], open: 'Open Architecture Portfolio' },
  { id: 'artworks', name: 'Artworks', line: '3D and 2D Mixed Media', inside: ['Renders', 'Films', 'Sculptures', 'Drawings'], open: 'Open Artworks Portfolio' },
  { id: 'about', name: 'About Glen', line: 'Designer and Creative, Singapore', inside: ['Background', 'Practice', 'Contact'], open: 'Open About Glen' }
]
const W = .72, H = .45, COLS = 2, ROWS = 3, CW = 640, CH = 400 // the glass in metres, and the sheet that holds all five pictures
const RAIL = 446, TOP = 74, GAP = 58
export const NET = { uNet: { value: null }, uWake: { value: [0, 0, 0, 0, 0, 0] }, uCall: { value: new THREE.Vector4(-1, -1, 0, 0) } }

// Drawn on top of the still picture: messages that travel along the line between the stations, and the faint grain of the glass.
export const NETLIGHT = /* glsl */`
uniform sampler2D uNet; uniform float uWake[6]; uniform vec4 uCall;
vec3 net(vec2 uv){
  vec2 g = uv*vec2(${COLS}., ${ROWS}.), c = min(floor(g), vec2(${COLS - 1}., ${ROWS - 1}.)), p = (g-c)*vec2(${CW}., ${CH}.); int id = int(c.y)*${COLS}+int(c.x); float w = uWake[id];
  vec3 s = texture2D(uNet, uv).rgb; float a = 0.;
  float near = exp(-abs(p.x-${RAIL}.)*.42);
  for (int i = 0; i < 3; i++) { float k = fract(uTime*(.055+.017*float(i)) + float(i)*.37), y = ${TOP}. + (mod(float(i), 2.) < .5 ? k : 1.-k)*${GAP * 4}.; a += exp(-pow((p.y-y)*.16, 2.))*.55; }
  // When a station is woken or opened, the news runs out to the others.
  if (uCall.x >= 0.) { float t = uTime-uCall.y, y0 = ${TOP}.+uCall.x*${GAP}., r = t*230.; a += exp(-pow((abs(p.y-y0)-r)*.09, 2.))*2.2*smoothstep(1.6, .4, t); }
  a *= near*step(${TOP - 4}., p.y)*step(p.y, ${TOP + GAP * 4 + 4}.);
  float row = .965+.035*sin(p.y*3.1416*.5), sheen = .012*smoothstep(.9, .2, abs(p.x/${CW}.+p.y/${CH}.-1.05-.25*sin(uTime*.11)));
  return (s*row + vec3(1., .52, .20)*a + sheen)*mix(.42, 1., w);
}`

export function createUnits(list, { prints, terrain }) {
  const units = STATIONS.map((s, i) => { const u = list.find(q => q.record === s.id); return u && { ...s, i, p: new THREE.Vector3(u.at[0], u.at[2], -u.at[1]), yaw: u.facing, lean: u.lean, size: u.size || 1, record: s.id, wake: 0 } }).filter(Boolean)
  const sheet = Object.assign(document.createElement('canvas'), { width: CW * COLS, height: CH * ROWS }), g = sheet.getContext('2d'), map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; NET.uNet.value = map
  const seen = new Set(), pics = [], info = { hour: 'dusk', tide: 'low', print: 0, tanks: 'growing', fire: 'lit', robot: 'XUNO', dog: 'About', at: null }
  const INK = '#f5f2ec', DIM = '#a9bdb4', AMBER = '#f0b072', BACK = '#0d1514'
  const still = (w, h, draw) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h); return c }
  const cut = (im, x, y, w, h) => still(410, 400, (k, W_, H_) => { const s = Math.max(W_ / w, H_ / h); k.drawImage(im, x + (w - W_ / s) / 2, y + (h - H_ / s) / 2, W_ / s, H_ / s, 0, 0, W_, H_) })
  // The next object to come off the printer, as the slicer sees it.
  pics[0] = still(410, 400, (k, w) => { k.fillStyle = '#101b19'; k.fillRect(0, 0, w, 400); k.strokeStyle = '#ffffff10'; for (let i = 0; i < 12; i++) { k.beginPath(); k.moveTo(i * 40, 0); k.lineTo(i * 40, 400); k.moveTo(0, i * 40); k.lineTo(w, i * 40); k.stroke() } const n = 34; for (let i = 0; i < n; i++) { const t = i / (n - 1), r = radius(t) * 1150, y = 262 - t * 205; k.strokeStyle = i > 22 ? '#a9bdb466' : i === 22 ? AMBER : '#f5f2ecd0'; k.lineWidth = i === 22 ? 3 : 1.4; k.beginPath(); k.ellipse(w / 2, y, r, r * .24, 0, 0, 7); k.stroke() } })
  const im = prints.image, S = im.width; pics[1] = cut(im, .322 * S, .432 * S, .297 * S, .188 * S); pics[3] = still(410, 400, (k, w, h) => { k.fillStyle = '#05080b'; k.fillRect(0, 0, w, h); k.drawImage(im, .615 * S, .806 * S, .289 * S, .165 * S, 6, 26, 398, 228) })
  // The shore itself, drawn from its real heights, with the camp fire marked.
  pics[4] = still(410, 400, (k, w, h) => { k.fillStyle = '#101b19'; k.fillRect(0, 0, w, h); const at = (i, j) => terrain.heightAt(-17 + i / w * 41, -20 + j / h * 40); for (let j = 0; j < h; j += 3) for (let i = 0; i < w; i += 3) { const z = at(i, j), f = Math.abs((z * 5) % 1), e = Math.abs(z) < .035; k.fillStyle = e ? INK : z > 0 && (f < .09 || f > .91) ? '#d9cdb890' : z <= 0 && ((i + j) % 12 === 0) ? '#6fa09a70' : '#0000'; k.fillRect(i, j, 2.4, 2.4) } const u = units.find(q => q.id === 'about'); if (u) { const x = (u.p.x + 17) / 41 * w, y = (u.p.z + 20) / 40 * h; k.fillStyle = AMBER; k.beginPath(); k.arc(x, y, 7, 0, 7); k.fill(); k.strokeStyle = AMBER; k.lineWidth = 2; k.beginPath(); k.arc(x, y, 15, 0, 7); k.stroke() } })
  const cover = new Image(); cover.onload = () => { pics[2] = cut(cover, 0, 0, cover.width, cover.height); draw() }; cover.src = 'archive/sg2-cover-s.webp'
  const reading = [() => `Printing ${info.print}%`, () => `Light: ${cap(info.hour)}`, () => `Tide ${cap(info.tide)}`, () => `Tanks ${cap(info.tanks)}`, () => `Fire ${cap(info.fire)}`]
  function cell(s, i) {
    const x = i % COLS * CW, y = (i / COLS | 0) * CH; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, CW, CH); g.clip(); g.fillStyle = BACK; g.fillRect(0, 0, CW, CH)
    if (pics[i]) g.drawImage(pics[i], 0, 0)
    let f = g.createLinearGradient(290, 0, 412, 0); f.addColorStop(0, '#0d151400'); f.addColorStop(1, BACK); g.fillStyle = f; g.fillRect(290, 0, 125, CH); f = g.createLinearGradient(0, 180, 0, 320); f.addColorStop(0, '#0d151400'); f.addColorStop(1, '#0d1514f0'); g.fillStyle = f; g.fillRect(0, 180, 412, 220)
    g.textBaseline = 'alphabetic'; g.fillStyle = INK; g.font = '600 46px "Geist Sans", sans-serif'; g.letterSpacing = '-1.4px'; g.fillText(s.name, 26, 290); g.letterSpacing = '0px'; g.fillStyle = '#e3ded3'; g.font = '400 19px "Geist Sans", sans-serif'; g.fillText(s.line, 28, 317)
    // What is inside, as small labels.
    g.font = '400 13px "IBM Plex Mono", monospace'; { let x = 28; for (const t of s.inside) { const w = g.measureText(t).width + 16; if (x + w > 412) break; g.strokeStyle = '#a9bdb480'; g.lineWidth = 1; g.strokeRect(x + .5, 330.5, w, 21); g.fillStyle = '#cfdcd5'; g.fillText(t, x + 8, 345); x += w + 6 } }
    g.fillStyle = AMBER; g.font = '500 18px "Geist Sans", sans-serif'; g.fillText('Open Portfolio', 28, 380); { const a = 28 + g.measureText('Open Portfolio').width + 10; g.strokeStyle = AMBER; g.lineWidth = 2; g.beginPath(); g.moveTo(a, 374); g.lineTo(a + 18, 374); g.moveTo(a + 12, 368); g.lineTo(a + 18, 374); g.lineTo(a + 12, 380); g.stroke() }
    // The other stations, joined by one line.
    g.strokeStyle = '#a9bdb470'; g.lineWidth = 2; g.beginPath(); g.moveTo(RAIL, TOP); g.lineTo(RAIL, TOP + GAP * 4); g.stroke(); g.fillStyle = DIM; g.font = '400 14px "IBM Plex Mono", monospace'; g.fillText('All Stations', RAIL - 8, 36)
    STATIONS.forEach((q, j) => { const v = TOP + j * GAP, me = j === i, been = seen.has(q.id); g.beginPath(); g.arc(RAIL, v, me ? 9 : 7, 0, 7); g.fillStyle = me ? AMBER : been ? DIM : BACK; g.fill(); g.strokeStyle = me ? AMBER : DIM; g.lineWidth = 2; g.stroke(); g.fillStyle = me ? AMBER : INK; g.font = `${me ? 600 : 500} 18px "Geist Sans", sans-serif`; g.fillText(q.name, RAIL + 22, v + 1); g.fillStyle = DIM; g.font = '400 14px "IBM Plex Mono", monospace'; g.fillText(reading[j](), RAIL + 22, v + 20) })
    g.fillStyle = DIM; g.font = '400 14px "IBM Plex Mono", monospace'; g.fillText(`Robot: ${info.robot}`, RAIL - 8, 358); g.fillText(`Dog: ${info.dog}`, RAIL - 8, 378); g.restore()
  }
  let told = '', wait = 0, stale = false
  function draw() { STATIONS.forEach(cell); map.needsUpdate = true; stale = false; wait = 5 }
  Promise.all(['600 50px "Geist Sans"', '500 18px "Geist Sans"', '400 14px "IBM Plex Mono"'].map(f => document.fonts?.load(f))).then(draw).catch(() => {}); draw()
  const call = i => NET.uCall.value.set(i, U.uTime.value, 0, 0)
  const q0 = new THREE.Quaternion(), e0 = new THREE.Euler(), on = (out, u, x, y) => out.set(x * W * u.size, y * H * u.size, .004).applyQuaternion(q0.setFromEuler(e0.set(-u.lean, u.yaw, 0, 'YXZ'))).add(u.p), v = new THREE.Vector3()
  return { units,
    // Where a finger lands: on the words "Open Portfolio".
    button: u => on(new THREE.Vector3(), u, -.33, -.42),
    // The four corners of the picture on the display, or nothing when it is out of view.
    corners(u, camera) { const c = []; for (const [x, y] of [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]]) { on(v, u, x, y).project(camera); if (v.z > 1) return null; c.push([(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]) } return c },
    near(p) { let n = null, m = 1e9; for (const u of units) { const d = Math.hypot(u.p.x - p.x, u.p.z - p.z); if (d < m) { m = d; n = u } } return n && STATIONS[n.i].name.replace(' Glen', '') },
    opened(u) { seen.add(u.id); call(u.i); draw() },
    set(o) { Object.assign(info, o); const s = JSON.stringify(info); if (s !== told) { told = s; stale = true } }, draw,
    // The readings are only written again while the visitor stands still, so walking is never interrupted.
    update(dt, p, still = true) {
      let close = 99; for (const u of units) { const d = Math.hypot(u.p.x - p.x, u.p.z - p.z), on = d < 5.2; close = Math.min(close, d); if (on && !u.on) call(u.i); u.on = on; u.wake = THREE.MathUtils.damp(u.wake, on ? 1 : 0, 2.6, dt); NET.uWake.value[u.i] = u.wake }
      if ((wait -= dt) < 0 && stale && still && close < 9) draw()
    } }
}

// What comes off the printer in the hut: a small vase, laid down ring by ring. It never stops; asking to watch makes a whole one in a quarter of a minute.
const PROFILE = [[0, .0], [.052, .0], [.074, .045], [.070, .110], [.036, .165], [.040, .205]], TALL = .205
const radius = t => { const y = t * TALL; for (let i = 2; i < PROFILE.length; i++) if (y <= PROFILE[i][1]) { const [a, b] = [PROFILE[i - 1], PROFILE[i]], k = (y - a[1]) / (b[1] - a[1]), s = k * k * (3 - 2 * k); return a[0] + (b[0] - a[0]) * s } return PROFILE.at(-1)[0] }
export function createPrinter(at) {
  const group = new THREE.Group(); if (!at) return { group, update() {}, watch() {}, share: 0, busy: false }; group.position.set(at[0], at[2] - .035, -at[1])
  const top = { value: 0 }, n = 44, pts = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2(radius(i / n), i / n * TALL)), pot = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...pts], 28), patch(new THREE.MeshLambertMaterial({ color: new THREE.Color(.50, .19, .08), side: THREE.DoubleSide }), { key: 'pot', uniforms: { uTop: top }, vertexHead: 'varying float vH;', vertex: 'vH = position.y;', head: 'varying float vH; uniform float uTop;', color: 'if (vH > uTop) discard; diffuseColor.rgb *= .78+.30*step(.45, fract(vH*330.)); diffuseColor.rgb += vec3(.9, .25, .05)*smoothstep(uTop-.006, uTop, vH);' }))
  const steel = patch(new THREE.MeshLambertMaterial({ color: 0x2a2c2d }), { key: 'plain' }), head = new THREE.Mesh(new THREE.BoxGeometry(.062, .075, .062).translate(0, .060, 0), steel), tip = new THREE.Mesh(new THREE.CylinderGeometry(.013, .003, .024, 8).translate(0, .012, 0), steel); head.add(tip); group.add(pot, head); group.traverse(o => o.layers.set(1))
  let share = .55, fast = 0, turn = 0, rest = 0
  return { group, get share() { return share }, get busy() { return fast > 0 }, watch() { if (fast > 0) return; share = 0; fast = 15; rest = 0 },
    update(dt, p) {
      if (Math.hypot(group.position.x - p.x, group.position.z - p.z) > 16) { share = (share + dt / 260) % 1; return }
      if (rest > 0) { rest -= dt; if (rest <= 0) share = 0 } else share = Math.min(1, share + dt / (fast > 0 ? 14 : 260)); if (fast > 0) fast -= dt; if (share >= 1 && rest <= 0) rest = 14
      turn += dt * (fast > 0 ? 9 : 2.4); top.value = share * TALL; const r = radius(share), up = rest > 0 ? .07 : 0; head.position.x = THREE.MathUtils.damp(head.position.x, rest > 0 ? .16 : Math.cos(turn) * r, 14, dt); head.position.z = THREE.MathUtils.damp(head.position.z, rest > 0 ? 0 : Math.sin(turn) * r, 14, dt); head.position.y = THREE.MathUtils.damp(head.position.y, share * TALL + up, 8, dt)
    } }
}
