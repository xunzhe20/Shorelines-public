import GUI from 'three/addons/libs/lil-gui.module.min.js'

// The development panel: every part of the atmosphere with its own switch and values, a before-and-after, and a benchmark.
// Opens with the ` key, or with ?dev in the address.
export function createAtmospherePanel({ film, air, LOOKS, names, look, choose, bench, note }) {
  const g = new GUI({ title: 'Atmosphere', width: 300 }), { fx } = film; g.domElement.style.zIndex = 9; g.domElement.addEventListener('pointerdown', e => e.stopPropagation())
  const state = { look: look(), compare: 0, before: false }, show = v => { film.compare = v; air.bypass(v >= 1) }
  g.add(state, 'look', names).name('Time of day').onChange(choose)
  const c = g.addFolder('Before and after'), hold = c.add(state, 'before').name('Show before  (B)').onChange(v => show(v ? 1 : state.compare)); c.add(state, 'compare', 0, .99, .01).name('Split screen').onChange(v => { state.before = false; hold.updateDisplay(); show(v) })
  const words = { tone: 'Film colour', split: 'Split tone', saturation: 'Saturation', contrast: 'Contrast', rolloff: 'Highlight roll-off', vignette: 'Vignette', grain: 'Film grain', dither: 'Dithering', bloom: 'Lamp and sun glow' }
  const range = { tone: { amount: [0, 1.5] }, split: { amount: [0, 3], shadows: 'c', lights: 'c', balance: [.2, .8] }, saturation: { amount: [0, 2] }, contrast: { amount: [0, 1.5] }, rolloff: { start: [.4, .95], amount: [0, 1.5] }, vignette: { amount: [0, 2], reach: [.02, .6] }, grain: { amount: [0, .12], size: [1, 3] }, dither: { amount: [0, 4] }, bloom: { amount: [0, 3] } }
  const p = g.addFolder('Finish, one shader'); for (const [k, r] of Object.entries(range)) { const f = p.addFolder(words[k]).close(); f.add(fx[k], 'on').name('On').onChange(film.apply); for (const [n, v] of Object.entries(r)) (v === 'c' ? f.addColor(fx[k], n) : f.add(fx[k], n, ...v)).onChange(film.apply) }
  const w = g.addFolder('In the world'), A = air.values, W = { fog: ['Distance haze', { density: [0, 4], start: [0, 40], height: [0, .4], most: [.2, 1] }], clouds: ['Cloud shadows', { amount: [0, 1.5], size: [.3, 3], speed: [0, 6] }], halos: ['Light glow sprites', { amount: [0, 3], size: [.3, 2.5] }], contact: ['Contact shadows', { ground: [0, 1.6], figures: [0, 1.5] }] }
  for (const [k, [n, r]] of Object.entries(W)) { const f = w.addFolder(n).close(); f.add(A[k], 'on').name('On').onChange(air.apply); for (const [q, v] of Object.entries(r)) f.add(A[k], q, ...v).onChange(air.apply) }
  const b = g.addFolder('Benchmark'), table = document.createElement('pre'); Object.assign(table.style, { margin: '4px 8px 8px', font: '11px/1.45 ui-monospace, monospace', whiteSpace: 'pre', overflowX: 'auto', userSelect: 'text' })
  table.textContent = film.timer.ok ? 'Same camera and size for every row.\nAbout half a minute.' : 'This browser does not give out graphics\ntimes, so rows show whole-frame time.'
  const run = b.add({ go: async () => { run.disable(); table.textContent = await bench(t => { table.textContent = t }); run.enable() } }, 'go').name('Measure every effect'); b.$children.append(table)
  b.add({ copy: () => navigator.clipboard?.writeText(table.textContent).then(() => note('Copied')) }, 'copy').name('Copy the numbers')
  g.add({ copy: () => navigator.clipboard?.writeText(JSON.stringify({ finish: fx, air: A }, null, 2)).then(() => note('Copied')) }, 'copy').name('Copy all values')
  return { get shown() { return !g._hidden }, toggle(v = g._hidden) { v ? g.show() : g.hide() }, flip() { state.before = !state.before; hold.updateDisplay(); show(state.before ? 1 : state.compare) } }
}
