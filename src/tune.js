import GUI from 'three/addons/libs/lil-gui.module.min.js'

// Author's panel, opened with ?tune in the address. Values can be copied out and pasted into looks.js.
export function createTuning({ U, LOOKS, setLook, names, look, film, walk, camera, renderer, setTide }) {
  const g = new GUI({ title: 'Tuning' }), s = { look: look(), ...LOOKS[look()], tide: 0, grain: 1, wind: 1, fov: camera.fov }
  const redo = () => { Object.assign(LOOKS[s.look], { sunPower: s.sunPower, fill: s.fill, ambient: s.ambient, exposure: s.exposure, fog: s.fog, lamp: s.lamp, rain: s.rain ?? .42 }); setLook(s.look) }
  s.rain ??= .42
  g.add(s, 'look', names).onChange(n => { Object.assign(s, { rain: .42 }, LOOKS[n]); s.look = n; setLook(n); g.controllersRecursive().forEach(c => c.updateDisplay()) })
  const l = g.addFolder('Light and weather')
  l.add(s, 'sunPower', 0, 8); l.add(s, 'fill', 0, 2); l.add(s, 'ambient', 0, 2); l.add(s, 'exposure', .5, 3); l.add(s, 'fog', 0, .03, .0002); l.add(s, 'lamp', 0, 1.5); l.add(s, 'rain', 0, 1); l.controllers.forEach(c => c.onChange(redo))
  const a = g.addFolder('Air and water'); a.add(s, 'wind', 0, 2).onChange(v => { U.uWind.value = v }); a.add(s, 'tide', 0, .4).onChange(setTide); a.add(s, 'grain', 0, 2).onChange(v => { film.fx.grain.amount = .03 * v; film.apply() })
  const c = g.addFolder('Camera'); c.add(s, 'fov', 30, 75).onChange(v => { camera.fov = v; camera.updateProjectionMatrix() })
  const marks = { Spawn: [-.2, 10], Puddle: [-.6, 11.6], Workshop: [-5.8, -.6], Photographs: [0, -11.4], Shore: [9, -3] }, b = g.addFolder('Bookmarks')
  for (const [n, [x, z]] of Object.entries(marks)) b.add({ go: () => { walk.place(x, z) } }, 'go').name(n)
  g.add({ copy: () => navigator.clipboard?.writeText(JSON.stringify({ look: s.look, ...LOOKS[s.look], wind: s.wind, grain: s.grain }, null, 2)) }, 'copy').name('Copy these values')
}
