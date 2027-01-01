import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { LOOKS } from './looks.js'
import { U, readSky } from './shared.js'
import { createTerrain } from './terrain.js'
import { createWater, createPuddles, ring } from './water.js'
import { createSky } from './sky.js'
import { createMaterials, createScenery, createHills, createUndergrowth } from './plants.js'
import { createRobot } from './robot.js'
import { createShadows } from './robotshadow.js'
import { createHorizon } from './horizon.js'
import { createSettlements } from './settlements.js'
import { createLeaves, createCrabs, createBirds, createFish, createFlutter, createFireflies } from './life.js'
import { readCreatures, createPerson, POSES } from './creatures.js'
import { createHand, createIdleHands } from './hand.js'
import { createKingfishers } from './kingfisher.js'
import { createOtter } from './otter.js'
import { createAchievements } from './achievements.js'
import { createHeron } from './heron.js'
import { ACTORS } from './actors.js'
import { fromFile } from './rig.js'
import { createPets } from './pets.js'
import { createVapour, createPrints, createBall, createRigs, createFood } from './traces.js'
import { createSound } from './sound.js'
import { createControls, createMap, createTouch, createPrompt, createViewfinder } from './hud.js'
import { createDevice } from './device.js'
import { createSurveyor } from './surveyor.js'
import { createUnits, createPrinter } from './units.js'
import { cap } from './words.js'
import { createLink } from './link.js'
import { createWeed, createSkippers, createDeep } from './shorelife.js'
import { createDetail } from './detail.js'
import { createLamplight } from './lamplight.js'
import { createSunMap } from './sunmap.js'
import { createFilm } from './film.js'
import { createAir } from './air.js'
import { createLoader } from './loader.js'
import { lead } from './site.js'
import { createWelcome } from './welcome.js'
import { CHECKS, ASKED, logPage } from './robotlog.js'
import { createCompany } from './company.js'
import { createOffshore } from './offshore.js'
import { createModelTown, createOldRobot, createRibbons, lampPoints } from './found.js'
import { buildTown } from './town.js'
import { solid } from './company.js'
import { createBell, createSkimmers } from './things.js'
import { findPath } from './path.js'
import { createWalk } from './walk.js'
import { createStations, createTags } from './stations.js'
import { createJournals, JOURNAL_ORDER } from './journals.js'
import { createBoundary } from './boundary.js'
import { createPlaces, readRelief } from './places.js'

const el = id => document.getElementById(id), params = new URLSearchParams(location.search)
const touch = matchMedia('(pointer: coarse)').matches, low = touch || params.has('low'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches

async function load() {
  // The size of each file as it travels, measured by the build, lets the bar move evenly.
  const names = ['height.bin', 'masks.bin', 'layout.json', 'kit.glb', 'stations.glb', 'places.json', 'creatures.bin', 'ruin.bin', 'settle.bin'], total = names.reduce((a, n) => a + (WORLD_SIZES[n] || 0), 0); let done = 0
  const read = async (r, name) => {
    if (!r?.ok) throw new Error(`${name}: ${r?.status ?? 'no answer'}`)
    const reader = r.body.getReader(), parts = []
    for (;;) { const { value, done: end } = await reader.read(); if (end) break; parts.push(value); done += value.length; el('bar').value = Math.min(done / total, 1); loader.progress(Math.min(done / total, 1) * .90) }
    return new Blob(parts)
  }
  const plain = async name => (await read(await fetch(new URL(`world/${name}`, document.baseURI)), name)).arrayBuffer()
  // Models travel squeezed; the page's first lines have already asked for them. Anything unexpected falls back to the plain file.
  const get = async name => {
    const early = window.early?.[name]; if (!early) return plain(name); const before = done
    try {
      const b = await read(await early, name), m = new Uint8Array(await b.slice(0, 2).arrayBuffer()); if (m[0] !== 0x1f || m[1] !== 0x8b) throw new Error(`${name}: not squeezed`)
      return await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    } catch (e) { done = before; return plain(name) }
  }
  const tl = new THREE.TextureLoader()
  const image = async (name, o = {}) => {
    const t = await tl.loadAsync(new URL(`world/${name}`, document.baseURI).href)
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = low ? 2 : 6
    return Object.assign(t, o)
  }
  const leaf = { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  const [h, m, l, k, st, pl, cr, ru, se, noise, sand, ripple, water, rock, leafM, leafF, treeline, prints, under] = await Promise.all([
    ...names.map(get), image('noise.webp'), image('sand_n.webp'), image('ripple_n.webp'), image('water_n.webp'), image('rock_n.webp'), image('leaf_mangrove.webp', leaf), image('leaf_forest.webp', leaf), image('leaf_treeline.webp', { ...leaf, wrapS: THREE.RepeatWrapping }), image('prints.webp', { ...leaf, flipY: false }), image('undergrowth.webp', { ...leaf, wrapS: THREE.RepeatWrapping })
  ])
  const models = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [kit, stations] = await Promise.all([models().parseAsync(k, ''), models().parseAsync(st, '')])
  const text = b => JSON.parse(new TextDecoder().decode(b))
  // Bodies: the built-in ones, or a model named in actors.js.
  const names_ = ['dog', 'cat', 'otter', 'king'], coats = Object.fromEntries(await Promise.all(names_.map(async n => { const t = await image(`coat_${n}.webp`, leaf); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = low ? 2 : 4; return [n, t] })));
  const creatures = readCreatures(cr, coats); await Promise.all(Object.entries(ACTORS).map(async ([kind, spec]) => {
    if (!spec.file) return; try { creatures[kind] = fromFile(await models().loadAsync(new URL(`world/models/${spec.file}`, document.baseURI).href), spec, creatures[kind](), kind) } catch (e) { console.warn(`${spec.file} could not be used, so the built-in ${kind} stays.`, e) }
  }))
  return { heights: new Uint16Array(h), masks: new Uint8Array(m), settle: se, layout: text(l), places: { ...text(pl), relief: readRelief(ru, text(pl).relief) }, kit: kit.scene, stations: stations.scene, creatures, tex: { noise, sand, ripple, water, rock, leafM, leafF, treeline, prints, under } }
}

for (const id of ['web', 'skip']) lead(el(id))
const loader = createLoader(el('cover'))
// Hands the browser a moment between two pieces of work, so nothing on screen freezes for long.
const breathe = () => globalThis.scheduler?.yield?.() ?? new Promise(go => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); go() }; c.port2.postMessage(0) })
async function start() {
  const canvas = el('view')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('test') })
  renderer.toneMapping = THREE.NoToneMapping
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false
  // Solid things are drawn nearest first, the wide ground after them and the far coast last, so little is worked out that something else then covers. Same picture, about a third faster among the stations.
  const late = new WeakMap(), rank = m => { let r = late.get(m); if (r === undefined) { const k = m.customProgramCacheKey?.() || ''; late.set(m, r = /^ground/.test(k) ? 1 : /^(plain|strip|horizon)/.test(k) ? 2 : 0) } return r }
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rank(a.material) - rank(b.material) || a.z - b.z || a.id - b.id)
  const data = await load()
  U.uNoise.value = data.tex.noise

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .08, 1400)
  camera.layers.enable(1)
  const sky = createSky(); scene.add(sky)
  await breathe()
  const terrain = createTerrain(data.heights, data.masks, data.layout.grid, data.tex); scene.add(terrain.mesh)
  loader.ground((x, z) => terrain.heightAt(x, z), -21, -28, 50, 50); loader.places((data.places.places || []).map(p => ({ name: p.place, x: p.at[0], z: -p.at[1] })), -21, -28, 50, 50)
  await breathe()
  const edge = createBoundary(data.places.boundary, terrain)
  // The one tall crown behind the balloon is kept lower, so the two never meet.
  for (const t of data.layout.items.forest_002 || []) if (Math.hypot(t[0] + 10.55, t[1] - 9.89) < .5) { t[7] *= .78; t[8] *= .66 }
  // The robot's charging place and its way out are kept clear of ferns and shrubs.
  for (const [k, list] of Object.entries(data.layout.items)) if (/^(fern|strap|shrub|vine|rock)/.test(k)) data.layout.items[k] = list.filter(t => { const dx = t[0] + 9.3, dy = t[1] + 2.6, u = Math.max(0, Math.min(2.4, dx * .68 - dy * .73)); return Math.hypot(dx - u * .68, dy + u * .73) > 1.15 })
  // Two places off the paths: the small town in the forest and the old robot among the mangroves. A way to each is kept just open.
  const TOWN = { at: [-15.1, 6.4], yaw: .30 }, OLDBOT = { at: [-4.2, -23.3], yaw: Math.atan2(-.62, -.78) }, WAYS = [[[-9.4, 11.6], [-12.4, 10.4], [-14.2, 9.2], [-14.8, 7.8]], [[-15.2, -.6], [-15.4, 2.6], [-16.6, 5.4], [-15.9, 8.0]], [[.6, -21.9], [-1.8, -22.2], [-3.4, -22.3]]]
  const cleared = (x, z, k = 0) => Math.hypot(x - TOWN.at[0], z - TOWN.at[1]) < 2.1 + k || Math.hypot(x - OLDBOT.at[0], z - OLDBOT.at[1]) < .9 + k || WAYS.some(w => w.some((p, i) => { if (!i) return false; const [a, b] = w[i - 1], dx = p[0] - a, dz = p[1] - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a - dx * t, z - b - dz * t) < .75 + k }))
  const gone = []; for (const [k, list] of Object.entries(data.layout.items)) if (/^(fern|strap|shrub|vine|rock)/.test(k)) data.layout.items[k] = list.filter(t => !cleared(t[0], -t[1], .7) || (gone.push(t), false)); data.layout.solids = data.layout.solids.filter(q => !gone.some(t => Math.hypot(t[0] - q[0], t[1] - q[1]) < .12))
  // Trees deep behind the first rows are never seen, so they are left out.
  for (const [k, list] of Object.entries(data.layout.items)) if (/^forest/.test(k)) data.layout.items[k] = list.filter(t => edge.inside(t[0], -t[1]) || edge.away(t[0], -t[1]) < 13)
  await breathe()
  const scenery = createScenery(data.kit, data.layout, createMaterials(data.tex), terrain.material, low)
  await breathe()
  const solids = [...data.layout.solids, ...data.places.solids, [TOWN.at[0], -TOWN.at[1], 1.0], [OLDBOT.at[0], -OLDBOT.at[1], .42]], places = createPlaces(data.places, terrain), start = data.places.start
  // Grass stays off floors, out of the way of the stations and off the worn path to the hut.
  const hut = data.places.places.find(p => p.category === 'XUNO')?.at || [-9, 2.6]
  const keep = (x, z) => {
    if (cleared(x, z, .5)) return true
    if (data.places.solids.some(([a, b, r]) => Math.hypot(x - a, z + b) < r + .75) || data.places.floors.some(f => Math.hypot(x - f[0], z + f[1]) < Math.max(f[3], f[4]) + .5) || data.layout.puddles.some(q => Math.hypot(x - q[0], z + q[1]) < q[2] * 1.5)) return true
    // Leave a clear way up to anything that can be inspected.
    for (const s of data.places.inspect || []) { const a = start[0] - s.at[0], b = start[1] - s.at[1], l = Math.hypot(a, b), u = x - s.at[0], v = -z - s.at[1], k = Math.max(0, Math.min(4.2, (u * a + v * b) / l)); if (Math.hypot(u - a / l * k, v - b / l * k) < 1.35) return true }
    const dx = hut[0] - start[0], dz = -hut[1] + start[1], t = Math.max(0, Math.min(1, ((x - start[0]) * dx + (z + start[1]) * dz) / (dx * dx + dz * dz)))
    return Math.hypot(x - start[0] - dx * t, z + start[1] - dz * t) < 1.5
  }
  await breathe()
  const water = createWater(terrain, data.tex, low ? [384, 384] : [640, 420]); scene.add(water)
  await breathe()
  const puddles = createPuddles(data.layout.puddles, terrain, data.tex, water); water.watch(data.layout.puddles)
  await breathe()
  const stations = createStations(data.stations, data.tex, data.places.movers)
  await breathe()
  const horizon = createHorizon(); let stone = null; stations.group.traverse(o => { if (!stone && o.isMesh && o.material.customProgramCacheKey() === 'st_coral') stone = o.material }); if (stone) scene.add(createSettlements(data.settle, stone))
  await breathe()
  scene.add(scenery, createHills(data.tex.treeline), horizon, stations.group, edge.group, createUndergrowth(data.tex.under, terrain, edge, keep, low), puddles.group)
  await breathe()
  const trees = Object.entries(data.layout.items).filter(([k]) => /^(forest|rhizophora)/.test(k)).flatMap(([, l]) => l.map(t => [t[0], -t[1]]))
  const leaves = createLeaves(trees, terrain, puddles, low ? 38 : 76), birds = createBirds()
  const crabs = createCrabs(terrain, (x, z) => solids.some(([a, b, r]) => Math.hypot(x - a, z + b) < r + .15) || places.top(x, z).name)
  scene.add(leaves.mesh, birds.mesh, crabs.group)
  // Everything that has moved into the old town. Points are given in the town's own axes: along, out to sea, up.
  const rel = places.relief, T = (x, y, z = 0) => rel.at(x, y, z), T2 = (x, y) => { const p = T(x, y); return [p[0], p[2]] }, onStone = (x, z) => rel.step(x, z, 1.0, -.6) ?? terrain.heightAt(x, z)
  await breathe()
  const tenants = createCrabs(terrain, () => false, { homes: [[1.28, -3.86], [-1.2, -4.0], [.35, 3.6], [-.62, 5.4], [-8.0, -2.3], [-9.6, -.6], [-3.5, -8.6], [4.4, -9.0]].map(p => T2(...p)), at: onStone })
  const skippers = createSkippers(places, terrain, [[.5, 5.60], [2.9, -7.2], [-3.4, -7.6], [-8.6, .4], [-5.9, -4.6], [3.9, -10.8], [-4.6, -11.0]].slice(0, low ? 4 : 7).map(p => T2(...p)))
  const topAt = (x, y, dz = -.05) => { const p = T(x, y); return [p[0], (rel.top(p[0], p[2]) ?? 1) + dz, p[2]] }
  const inWay = (x, z) => { const s = places.top(x, z); return s.name && s.name !== 'Jetty' && s.y > U.uLevel.value - .22 || solids.some(([a, b, r]) => Math.hypot(x - a, z + b) < r + .16) }
  const PERCH = topAt(-8.13, -3.36)
  const kings = createKingfishers(data.creatures.king, [topAt(-.55, 9.40), topAt(-1.75, 8.75), T(.45, 2.95, 5.66), topAt(-7.0, -3.4), topAt(-10.9, -3.3), T(1.28, 4.15, 1.44), topAt(5.32, -9.9), T(3.75, -.55, 3.02), PERCH], 2, terrain, { fly: p => sound.wings(p.x, p.z, .4), call: p => sound.kingfisher(p.x, p.z), splash: p => sound.splash(p.x, p.z, .5), blocked: inWay, dive: b => { diving = b } }); let diving = null
  const weed = createWeed(terrain, [[-3, 6, 1.6], [2.6, 6.5, 1.5], [0, 9, 2.2], [-3.4, 10.5, 1.8], [3, 11, 2], [-1, 13, 2.4], [-4, 17, 2.6], [1, 19, 3], [-4.6, 1.5, 1.4], [4.4, .5, 1.4], [-8.4, -.4, 1.1], [-3.6, 4.6, 1.2]].map(([x, y, r]) => [...T2(x, y), r]), low ? 170 : 420)
  const basin = [[0, 9.5], [2.8, 11.5], [-2.6, 14.4], [1, 17], [-5, 12.8], [3.4, 8.4]].map(p => T2(...p)), deep = createDeep(terrain, basin, low ? 4 : 8)
  scene.add(tenants.group, skippers.mesh, kings.group, weed, deep.group)
  const switchAt = data.places.actions.find(a => a.action === 'lamp')?.at || [0, 0]
  const near_ = (l, p, d) => Math.hypot(l[0] - p[0], l[1] - p[1]) < d, hutLamp = data.places.lamps.find(l => near_(l, switchAt, .8)), fireLamp = data.places.fires[0]; let hutOn = 1
  if (hutLamp) U.uHutAt.value.set(hutLamp[0], hutLamp[2] - .4, -hutLamp[1], 4.4); if (fireLamp) U.uFireAt.value.set(fireLamp[0], fireLamp[2] + .24, -fireLamp[1], 3.2)

  // Where the shallows are at each state of the tide, found once from the ground itself.
  const shoal = (lo, hi, gap, limit, seed) => { const out = []; for (let i = 0; i < 2600 && out.length < limit; i++) { const x = -20 + (i * .7549 + seed) % 1 * 50, z = -27 + (i * .5698 + seed * 1.7) % 1 * 50, h = terrain.heightAt(x, z); if (h > lo && h < hi && (edge.inside(x, z) || edge.away(x, z) < 5) && ![[.8, 0], [-.8, 0], [0, .8], [0, -.8]].some(([a, b]) => terrain.heightAt(x + a, z + b) > hi + .22) && !solids.some(([a, b, r]) => Math.hypot(x - a, z + b) < r + .7) && ![[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([a, b]) => places.top(x + a, z + b).name) && !out.some(o => Math.hypot(o[0] - x, o[1] - z) < gap)) out.push([x, z]) } return out }
  // Fish keep to water that can be seen into: most of them round the jetty, the rest off the rocks.
  const deeps = shoal(-.42, -.17, 4.2, 40, .3), byFar = (x, z, n) => [...deeps].sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z)).slice(0, n)
  const fish = createFish(terrain, [...new Set([...byFar(20, 8, low ? 1 : 2), ...basin.slice(0, low ? 2 : 4), T2(-3.4, 7.4), T2(2.4, 6.0), ...(low ? [] : [T2(-4.7, 1.6)])])], low ? 8 : 12)
  const shallows = [...shoal(-.22, -.05, 4.2, 13, .1), ...shoal(.04, .20, 4.2, 9, .6), ...[[17.5, 8.66], [12.6, 9.7]].map(([x, z]) => [x, z, places.top(x, z).y])]
  const beds = [[-6.6, .2], [-7.6, 1.4], [-5.2, -4.6], [2.4, -11.6], [-.6, -11.4], [-5.4, 9.4], [8.1, -3.9], [4.8, 9.6], [8.0, 9.6]].map(([x, z]) => [x, z, places.top(x, z).y + .75])
  const flutter = createFlutter(terrain, beds, data.layout.puddles.slice(1, 3).map(q => [q[0], -q[1], q[3]]), low ? 6 : 11)
  const verge = trees.filter(([x, z]) => { const d = edge.away(x, z); return d < 7 && x < 6 && Math.hypot(x, z - 2) < 16.5 && terrain.heightAt(x, z) > .3 }), flies = createFireflies(terrain, verge.length ? verge : [[0, 0]], low ? 45 : 90)
  const vapour = createVapour(data.places.steam, data.places.fires, low), ball = createBall(terrain, places, 5.2, 1.0)
  const scanAt = data.places.actions.find(a => a.action === 'scan')?.at, rigs = createRigs(data.places.vessels, scanAt), food = createFood(data.places.actions.find(a => a.action === 'bowl')?.at)
  const units = createUnits(data.places.units || [], { prints: data.tex.prints, terrain }), printer = createPrinter(data.places.actions.find(a => a.action === 'print')?.at); scene.add(printer.group)
  const trails = [[[-5.6, 1.4], [-3.6, 1.9], [-1.4, 4.0], [1.0, 5.2]], [[3.7, 7.8], [5.0, 9.6], [6.3, 10.9]], [[-5.1, .3], [-3.0, -2.5], [-1.7, -5.3], [-1.2, -6.0]], [[-.9, -10.4], [.4, -11.8]], [[-1.8, 8.6], [-4.0, 9.7], [-5.9, 10.2]], [[3.4, -8.6], [4.2, -10.4]]]
  await breathe()
  const prints = createPrints(terrain, places, trails, low ? 70 : 130)
  scene.add(food.group, fish.mesh, flutter.mesh, flies.mesh, vapour.mesh, ball.mesh, rigs.group, prints.mesh)
  // Lighter versions for the distance and for reflections.
  const detail = await createDetail(); detail.split(scenery, { cell: 12, least: 4000 }); detail.add(scenery, { reach: low ? 4 : 8, weld: true, small: .10 }); detail.split(stations.group, { cell: low ? 16 : 11 }); detail.add(stations.group, { reach: low ? 5 : 9, share: .22, small: .07, least: 500, only: o => o.parent === stations.group })
  await breathe()
  const small = []; scenery.traverse(o => { if (o.userData.small) { if (!o.boundingSphere) o.boundingSphere = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); small.push(o) } })
  let reach = low ? 24 : 30
  await breathe()
  const robot = createRobot(), person = createPerson(data.creatures.person); person.object.visible = true; scene.add(robot.object, person.object); const hand = createHand(data.creatures.arm, camera, person), sides = createIdleHands(data.creatures.arm, person); scene.add(hand.object); puddles.adopt(robot); puddles.adopt(person)
  const cast = createShadows(renderer, low ? 320 : 512)

  const sun = new THREE.DirectionalLight(); scene.add(sun, sun.target)
  sun.layers.enable(1)
  sun.shadow.mapSize.setScalar(2048)
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 24, bottom: -22, near: 1, far: 170 }); sun.shadow.camera.layers.enable(1)
  sun.target.position.set(0, 0, -4);

  await breathe()
  const lamplight = createLamplight(data.places.lamps, data.places.fires, hutLamp && { x: hut[0], z: -hut[1] }, terrain, places); scene.add(lamplight.halo)
  const film = createFilm(renderer, 2), air = createAir(), bake = createSunMap(renderer, scene, sun, 2048)
  const walkAt = new THREE.Vector3()
  function setLook(name) {
    const l = LOOKS[name]
    U.uSun.value.set(...l.sun); l.sky.forEach((c, i) => U[`uSky${i}`].value.set(...c)); U.uGlow.value.set(...l.glow); U.uCore.value.set(...l.core); U.uFog.value = l.fog; U.uLamp.value = l.lamp; U.uRain.value = l.rain ?? .42; U.uCloud.value = l.cloud ?? 0; U.uNight.value = l.night ? 1 : name === 'dusk' ? .45 : name === 'sunset' ? .16 : 0
    sun.color.setRGB(...l.sunColor); sun.intensity = l.sunPower; sun.position.copy(sun.target.position).addScaledVector(U.uSun.value, 80)
    // Light bounced onto the land is less purple than the sky itself, so sand and leaves keep their own colour.
    for (let i = 0; i < 4; i++) { const v = U[`uSky${i}`].value, m = v.x * .4 + v.y * .4 + v.z * .2; v.lerp(new THREE.Vector3(m * 1.06, m, m * .88), .62) }
    for (let i = 0; i < 4; i++) U.uEnv.value[i].copy(U[`uSky${i}`].value); U.uAmbient.value = l.ambient; readSky({ power: l.fill, color: l.fillColor })
    l.sky.forEach((c, i) => U[`uSky${i}`].value.set(...c))
    film.look(l); air.look(l); detail.update(walkAt, true); terrain.detail(walkAt, 999); bake([water, sky, puddles.group])
  }

  let tide = 0, told = 0, moving = false
  const hint = el('hint'), hud = el('hud'), tell = (text, ms = 2600) => { hint.textContent = text; hint.classList.add('on'); clearTimeout(told); told = setTimeout(() => hint.classList.remove('on'), ms) }
  const P = name => { const a = data.places.actions.find(q => q.action === name)?.at; return a && [a[0], -a[1]] }
  const sound = createSound({ points: { fire: data.places.fires[0] && [data.places.fires[0][0], -data.places.fires[0][1]], fan: [-8.7, -2.4], pump: P('tide'), radio: [-8.682, -1.842], clip: [1.2, -13.3], jetty: [20.5, 7.6], ruin: data.places.relief && [14.4, -9.8] } })
  let shooting = false, lens = 35, wheel = null, egret = null
  const walk = createWalk({ canvas, camera, person, terrain, edge, places, start, solids, calm, touch, startYaw: .117, level: () => U.uLevel.value, on: {
    edge: () => { if (moving) tell('Edge of the survey area') }, move: () => { moving = true },
    step: (s, v) => {
      const wet = puddles.at(walk.pos.x, walk.pos.z), h = walk.heading, x = walk.pos.x + Math.cos(h) * -foot * .10, z = walk.pos.z - Math.sin(h) * -foot * .10; foot = -foot
      sound.step(wet ? 'water' : s, (.46 + v * .025) * (walk.low ? .5 : 1), true)
      // Wet soles leave a short trail on dry steps and boards.
      if (wet || s === 'water') soles = 9; else if (s === 'wood' || s === 'stone') { if (soles-- > 0) prints.stamp(x, z, h, 'boot', walk.foot, soles / 9) } else prints.stamp(x, z, h, 'boot')
    },
    jump: s => sound.jump(s), land: (s, k) => { const wet = puddles.at(walk.pos.x, walk.pos.z); sound.land(wet ? 'water' : s, k); if (wet || s === 'water') ring(walk.pos.x, walk.pos.z) },
    click: () => act('open') || act('use'), wheel: d => wheel ? (wheel(d), true) : false, stand: () => { if (shooting) shoot(false) }
  } })
  let foot = 1, soles = 0; const seen = new THREE.Vector3()
  const STONES = [[23.5, 6.85], [13.4, 6.4]]
  const tags = createTags(data.places.places.map(p => ({ ...p, title: cap(p.title) })), el('tags'))
  const controls = createControls(hud, touch)
  const set = (id, v) => { el(id).lastElementChild.textContent = cap(v) }

  // The hours in the order they come. `after rain` is the late afternoon.
  const names = ['sunset', 'dusk', 'night', 'day', 'after rain'], hour = n => ({ day: 'midday', 'after rain': 'afternoon' })[n] || n; let look = 1
  el('light').onclick = () => { look = (look + 1) % names.length; setLook(names[look]); set('light', hour(names[look])) }
  el('tide').onclick = () => { tide = tide ? 0 : .26; set('tide', tide ? 'high' : 'low') }
  await breathe()
  setLook(names[look]); set('light', hour(names[look]))

  // The reader. The camera slides aside so the shore stays in view beside it.
  let aside = 0, asideTo = 0, endingHint = false
  const device = createDevice({
    root: el('reader'),
    onOpen: w => { asideTo = w; document.body.style.setProperty('--aside', `${w}px`); walk.pause(true); sound.read(true); document.body.classList.add('reading') },
    onResize: w => { asideTo = w; document.body.style.setProperty('--aside', `${w}px`) },
    log: () => robotLog(), onClose: () => { asideTo = 0; walk.pause(false); sound.unlink(); link.close(); surveyor.listen(false); if (endingHint) { endingHint = false; setTimeout(() => tell('Someone kept a light on the other side. Try the red chair, after dark.', 6500), 1200) } walk.tend(null); sound.read(false); document.body.classList.remove('reading') }
  })
  el('archive').onclick = () => ownTablet()
  // Everything that is pressed is pressed by hand. From further off the visitor first takes the step or two that brings it within reach, so the hand is always seen.
  let reaching = null
  // `from` is the spot to press it from, for things that have a front.
  function reachFor(p, then, from, job) {
    if (reaching || hand.busy || care || feedAt) return; const d = Math.hypot(p.x - walk.pos.x, p.z - walk.pos.z), near = .58; reaching = { p: p.clone(), then, from, job, t: 0, best: 9, still: 0 }; document.body.classList.add('taking')
    walk.tend({ ...(p.y - walk.pos.y < .75 ? { high: 1.12 } : {}), at: v => v.copy(p), leave: () => { if (reaching && !reaching.done) { reaching = null; document.body.classList.remove('taking') } } })
    if (from) { if (Math.hypot(from[0] - walk.pos.x, from[1] - walk.pos.z) > .16) walk.walkTo(...from) }
    else if (d > near + .14) walk.walkTo(p.x + (walk.pos.x - p.x) * near / d, p.z + (walk.pos.z - p.z) * near / d)
  }
  function reachOut(dt) {
    const r = reaching; if (!r) return; r.t += dt; const d = r.from ? Math.hypot(r.from[0] - walk.pos.x, r.from[1] - walk.pos.z) + .56 : Math.hypot(r.p.x - walk.pos.x, r.p.z - walk.pos.z); if (d < r.best - .01) { r.best = d; r.still = 0 } else r.still += dt
    if (!r.on && r.t > .12 && (d < .76 || r.still > .30 && walk.speed < .3 || r.t > 2.6)) { r.on = true; walk.stop(); const then = () => { r.done = true; document.body.classList.remove('taking'); r.then() }; r.job ? r.job(then) : hand.do('press', { at: r.p, then }) }
    if (r.on && r.done && !hand.busy || r.t > 6) { reaching = null; document.body.classList.remove('taking'); if (!device.isOpen && !link.active) walk.tend(null) }
  }
  // A tablet: the finger lands on it, its screen crosses to the right, and the page opens there.
  const link = createLink(document.body, { calm })
  const project = u => { walk.pause(true); sound.link(u.p.x, u.p.z); units.opened(u); link.open(() => units.corners(u, camera), device.place, () => device.open(u.record)) }
  const openTablet = u => reachFor(units.button(u), () => project(u))
  // From anywhere: the visitor's own tablet, with everything on it.
  const ownTablet = () => { if (device.isOpen || link.active || reaching) return; walk.pause(true); sound.link(walk.pos.x, walk.pos.z); link.open(() => null, device.place, () => device.open('home')) }
  // A journal is read, not pressed: from its reading side, a page is taken by the corner and turned, and then it lies open in the panel.
  const journals = createJournals(data.places.books || [], { low }), pagesRead = new Set(); scene.add(journals.leaf)
  const readBook = b => reachFor(b.p, () => { walk.pause(true); device.open(`note:${b.id}`); finds.find('journal'); pagesRead.add(b.id); if (JOURNAL_ORDER.every(k => pagesRead.has(k)) && finds.find('pages')) endingHint = true }, [b.p.x + b.side.x * .60, b.p.z + b.side.z * .60], then => hand.do('leaf', { book: b, turn: (a, out) => journals.turn(b, a, out), sound: () => sound.page(), then, end: () => setTimeout(() => journals.turn(b, null), 500) }))
  const lite = () => canvas.focus({ preventScroll: true }), duck = v => { walk.duck(v) }
  const heard = () => ({ on: 'on', nature: 'No Music', off: 'off' })[sound.mode], mute = () => { sound.toggle(); set('sound', heard()) }
  el('sound').onclick = mute; set('sound', heard())
  for (const k of ['pointerdown', 'pointerup', 'keydown']) addEventListener(k, () => sound.wake(), { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => sound.hide(document.hidden))
  // The menus stay as they were left, so there is no hurry while walking.
  el('more').onclick = () => { const v = el('options').classList.toggle('open'); el('more').setAttribute('aria-expanded', v); el('more').textContent = v ? 'Close' : 'Options'; document.body.classList.toggle('choosing', v) }

  // Animals that are not in a hurry.
  const spots3 = { dog: [[2.6, 9.2], [4.6, 8.8], [6.4, 11.4], [-2.4, 2.4], [5.4, -2.2], [2.4, -9.2], [9.2, 5.6], [-3.6, 10.6], [.6, 12.6]], cat: [[-6.0, 1.7], [-8.4, -2.0], [-6.9, -1.5], [3.6, 5.5], [1.4, -11.7], [-6.4, -5.2], [7.0, 10.9]], bowl: P('bowl') }
  // Stones with a flat top the dog (d) and the cat (c) like, and where they jump up from.
  const PERCHES = [['cd', 12, -.25, 12.55, -.25], ['cd', 9.75, -8.25, 9.1, -7.88], ['cd', 4.75, -6.75, 4.1, -7.13], ['cd', 3, -2.75, 2.52, -3.03], ['c', 13.25, -7, 12.67, -6]].map(([who, x, z, fx, fz]) => ({ who, at: [x, z], foot: [fx, fz] }))
  const pets = createPets(data.creatures, { places, walk, spots: spots3, level: () => U.uLevel.value, perches: PERCHES, hooks: { hop: a => sound.paw(a.pos.x, a.pos.z, 'sand'), back: () => finds.find('fetch'), ate: () => { food.eat(); if (Math.hypot(pets.cat.pos.x - walk.pos.x, pets.cat.pos.z - walk.pos.z) < 14) finds.find('bowl') }, settled: k => { if (k === 'pair') sound.voice('dog') }, tap: a => sound.tap(a.pos.x, a.pos.z), pounce: a => sound.paw(a.pos.x, a.pos.z, 'sand'), lead: () => setTimeout(() => { if (pets.leading) tell('The dog wants to show you something.', 4200) }, 2400), woof: a => sound.woof(a.pos.x, a.pos.z), hiss: a => sound.hiss(a.pos.x, a.pos.z), ball: () => sound.ball(.4), paw: a => { const s = places.top(a.pos.x, a.pos.z); sound.paw(a.pos.x, a.pos.z, s.name ? 'wood' : 'sand'); if (!s.name) prints.stamp(a.pos.x, a.pos.z, a.yaw, a.kind) } } })
  // The survey robot has its own rounds between the bench, the crossing and the ruin.
  const surveyor = createSurveyor(robot, { places, walk, level: () => U.uLevel.value, stops: { dock: T2(-6.89, -25.79), corner: [...T2(.62, -4.55), .12], stair: [...T2(-.9, -5.2), .12], rail: T2(1.75, -10.9), arch: T2(-.2, -10.4), wander: [[2.6, 9.2], [4.6, 8.8], [6.0, 10.6], [-2.4, 2.4], [5.4, -2.2], [2.0, -9.6], [8.6, 5.8]] },
    looks: { dock: T(-3.0, -25.79, .9), corner: T(1.60, -3.10, .95), rail: T(-1.62, -4.98, .6), stair: T(-2.4, -2.6, .7), arch: T(1.6, -3.3, 1.2) }, hooks: { hello: p => sound.hello(p.x, p.z), scan: (p, v) => { sound.survey(p.x, p.z, v); if (v && !surveyor.asked && Math.random() < .55) hunt(p) }, photo: o => keepFrame(o), step: (p, f) => sound.servo(p.x, p.z, f) } })
  // The cat has seen the light before. It follows the robot, and waits for it.
  const hunt = p => { const c = pets.cat.pos; if (Math.hypot(c.x - p.x, c.z - p.z) < 17) pets.chase(out => { out[2] = surveyor.scanning; if (out[2]) return surveyor.light(out); if (!surveyor.asked || surveyor.asked.shot) return null; out[0] = surveyor.pos.x; out[1] = surveyor.pos.z; return out }) }
  // What the robot has on its memory. Its light runs down the display from its lens, and the page is uncovered behind it.
  const onLens = () => { robot.head.getWorldPosition(sv0); sv0.project(camera); return sv0.z < 1 && Math.abs(sv0.x) < 1.2 ? [(sv0.x + 1) / 2 * innerWidth, (1 - sv0.y) / 2 * innerHeight] : null }, sv0 = new THREE.Vector3()
  const openLog = () => { if (link.active) return; walk.pause(true); surveyor.listen(true); sound.probe(surveyor.pos.x, surveyor.pos.z); link.open(onLens, device.place, () => device.open('log'), { fan: true }) }
  // A picture through another lens, three wide to two high, whatever the shape of the display: drawn once and put away, and then the view is drawn again so that nothing flickers.
  const lensCam = new THREE.PerspectiveCamera()
  function snap(eye, aim, fov, { hide = [], show } = {}) {
    const w = innerWidth, h = innerHeight, cut = Math.min(1, w / h / 1.5), c = Object.assign(document.createElement('canvas'), { width: 720, height: 480 }), kept = hide.map(o => o.visible), src = renderer.domElement
    lensCam.fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) / cut) * 180 / Math.PI; lensCam.aspect = w / h; lensCam.near = .05; lensCam.far = camera.far; lensCam.layers.mask = camera.layers.mask; lensCam.position.set(...eye); lensCam.lookAt(...aim); lensCam.updateProjectionMatrix(); lensCam.updateMatrixWorld()
    hide.forEach(o => { o.visible = false }); show?.(); nearby(lensCam.position); terrain.detail(lensCam.position, 99); detail.update(lensCam.position); film.render(scene, lensCam, U.uTime.value)
    const H = src.height * cut, W = H * 1.5; c.getContext('2d').drawImage(src, (src.width - W) / 2, (src.height - H) / 2, W, H, 0, 0, 720, 480)
    hide.forEach((o, i) => { o.visible = kept[i] }); person.whole(walk.away > .45); person.object.visible = false; nearby(walk.pos); terrain.detail(walk.pos, 99); detail.update(walk.pos); film.render(scene, camera, U.uTime.value); return c
  }
  // Something the visitor pointed at. The picture is taken the moment its light passes, and it writes its own line about it.
  const askedFor = [], keepFrame = o => {
    robot.head.getWorldPosition(sv0); const eye = [sv0.x, sv0.y, sv0.z], c = snap(eye, o.look, o.key === 'far' ? 24 : o.key === 'sky' || o.key === 'balloon' ? 40 : 48, { hide: [robot.object], show: () => { person.whole(true); person.object.visible = !walk.seated } }), [title, type, text] = ASKED[o.key] || ASKED.stone
    askedFor.unshift({ canvas: c, title, type, text, stamp: `${cap(names[look])}, ${tide ? 'High Water' : 'Low Water'}` }); askedFor.length = Math.min(5, askedFor.length); sound.click(o.look[0], o.look[2]); tell('It kept the picture in its survey log.', 3600); finds.find('ask')
  }
  function robotLog() {
    const last = surveyor.log.at(-1), stage = last?.stage || 'corner', mins = last ? Math.round((performance.now() - last.at) / 60000) : 0, ago = !last ? 'Before you came' : mins < 1 ? 'Just now' : mins === 1 ? 'One minute ago' : `${mins} minutes ago`
    const live = async id => {
      await new Promise(ok => setTimeout(ok, id === 'visitor' ? 260 : 30))
      if (id === 'visitor') { robot.head.getWorldPosition(sv0); const e = sv0.toArray(); return snap(e, [walk.pos.x, walk.pos.y + 1.05, walk.pos.z], 58, { hide: [robot.object], show: () => { person.whole(true); person.object.visible = true } }) }
      const q = CHECKS[id]; return snap(q.eye, q.aim, q.fov, { hide: [robot.object, person.object] })
    }
    return logPage({ live, calm, now: { asked: askedFor, old: finds.has('old'), stage, ago, next: stage === 'rail' ? 'When the tide turns' : ['corner', 'stair'].includes(stage) ? 'At low water' : 'After the next strong wind', battery: surveyor.battery, light: cap(names[look]), tide: tide ? 'High Water' : 'Low Water', going: { survey: 'More repairs to read after this.', wander: 'Next: a walk along the beach. Reason: none given.', dock: 'Going back to charge after this.' }[surveyor.ahead] } })
  }
  // Being with an animal, or with the robot: turn to it, let it come close, kneel, and reach out. Any step lets go.
  // Heights and distances are read from the animals themselves, so another model needs nothing changed here.
  let care = null, holding = false; const reachAt = new THREE.Vector3(), lookAt = new THREE.Vector3(), handAt = new THREE.Vector3(), mark = new THREE.Vector3(), slope = new THREE.Vector3()
  const partOf = k => k === 'robot' ? surveyor : pets[k], gap = k => Math.hypot(partOf(k).pos.x - walk.at.x, partOf(k).pos.z - walk.at.z), beside = { dog: pets.dog.size * 2.25, cat: pets.cat.size * 2.75 }
  const headOf = (k, v) => { if (k === 'robot') return v.set(surveyor.pos.x, surveyor.pos.y + .80, surveyor.pos.z); pets[k].bones.head.getWorldPosition(v); return v }
  function tend(kind) {
    if (care) { if (care.kind === kind) hand.more(4); return } if (hand.busy) return
    // An otter is watched, never touched: down low, still, and from where it is happy to have you.
    if (kind === 'otter') { care = { kind, t: 0, since: 0, stage: 'watch', look: { high: .98, at: v => { v.copy(lookAt) }, leave: () => finish(true) } }; otter.head(lookAt); walk.stop(); walk.tend(care.look); otter.watch(true); tell('Stay low and quiet. It will get on with its day.', 4200); return }
    // A heron only fishes while nobody moves. Crouch, keep still, and it comes a little closer, strikes, and lifts its catch.
    if (kind === 'heron') { care = { kind, t: 0, since: 0, stage: 'watch', look: { high: 1.0, at: v => { v.copy(lookAt) }, leave: () => finish(true) } }; egret.head(lookAt); walk.stop(); walk.tend(care.look); egret.hunt([walk.pos.x, walk.pos.z]); tell('Hold still. It is hunting for a fish.', 5200); return }
    const it = partOf(kind), d = Math.max(.01, gap(kind)), ux = (it.pos.x - walk.pos.x) / d, uz = (it.pos.z - walk.pos.z) / d
    care = { kind, t: 0, since: 0, stage: kind === 'cat' ? 'offer' : 'near', look: { at: v => { v.copy(lookAt) }, leave: () => finish(true) } }; headOf(kind, lookAt); walk.tend(care.look)
    if (kind === 'dog') pets.call(Math.abs(d - beside.dog) > .10 ? [walk.pos.x + ux * beside.dog, walk.pos.z + uz * beside.dog] : null)
    else if (kind === 'cat') {
      // Down low, with a hand held out at the height of its nose.
      const s = pets.cat.size; care.look.high = .98; care.dir = [ux, uz]; care.hand = [walk.pos.x + ux * .5, walk.pos.y + s * 1.1, walk.pos.z + uz * .5]; handAt.set(...care.hand); const care_ = care; pets.offer(true, care.hand); hand.do('offer', { at: () => handAt.set(walk.pos.x + care_.dir[0] * .50, walk.pos.y + s * 1.12, walk.pos.z + care_.dir[1] * .50) }); if (pets.trust < .6) tell('Keep still, and let it come to you.', 3600)
    } else if (d > 1.34) walk.walkTo(it.pos.x - ux * 1.22, it.pos.z - uz * 1.22)
  }
  function finish(left) {
    if (!care) return; const { kind, stage } = care; care = null; if (kind === 'heron') { egret.hunt(null); if (!left) walk.tend(null); return } if (kind === 'otter') { otter.watch(false); if (!left) walk.tend(null); return } if (kind === 'cat') pets.offer(false); if (kind !== 'robot' && (stage === 'touch' || kind === 'dog')) pets.stroke(kind, false); if (!left) walk.tend(null); hand.end()
  }
  function touchIt(kind) {
    const a = pets[kind]; care.stage = 'touch'; care.since = 0; walk.stop(); if (kind === 'cat') pets.offer(false); pets.stroke(kind, true); sound.pat(kind); care.find = true
    hand.do('stroke', { skin: a.skin, scratch: true, time: kind === 'dog' ? 9.5 : 10.5, press: v => { a.body.press = v }, brush: soft => sound.brush(kind, soft), end: () => finish() }); sound.voice(kind); if (!told2) { told2 = true; tell(touch ? 'Tap again to keep going. Move to stop.' : 'E keeps going. Take a step to stop.', 3200) }
  }
  let told2 = false
  function tending(dt) {
    if (!care) return
    if (care.kind === 'otter') { care.t += dt; otter.head(mark); if (otter.hidden) mark.y = U.uLevel.value; lookAt.lerp(mark, 1 - Math.exp(-2.6 * dt)); if (otter.done && care.t > 4) finds.find('otter'); if (Math.hypot(otter.pos.x - walk.pos.x, otter.pos.z - walk.pos.z) > 22) finish(); return }
    if (care.kind === 'heron') { care.t += dt; egret.head(mark); lookAt.lerp(mark, 1 - Math.exp(-2.6 * dt)); if (egret.caught && !care.got) { care.got = care.t; finds.find('heron'); tell('It caught one.', 2600) } if (care.got && care.t > care.got + 3.6 || care.t > 15 || egret.state !== 'stand') finish(); return }
    const { kind, stage } = care, d = gap(kind); care.t += dt; care.since += dt
    if (kind !== 'robot') { headOf(kind, mark); mark.lerp(stage === 'offer' ? handAt : hand.palm, stage === 'offer' ? .45 : stage === 'touch' ? .38 * hand.weight : 0) } else headOf(kind, mark); lookAt.lerp(mark, 1 - Math.exp(-5 * dt))
    if (stage === 'near') {
      if (kind === 'robot') { if (d < 1.42 && (walk.speed < .25 || care.t > 1.6) || care.t > 3 && d < 1.7) { care.stage = 'touch'; care.look.high = 1.24; care.since = 0; walk.stop(); surveyor.hail() } else if (care.t > 5) finish() }
      else {
        // Kneeling starts while the dog is still arriving. The hand waits until it sits.
        if (d < beside.dog * 1.6) care.look.high = Math.max(.86, pets.dog.skin.top + .38)
        if (!pets.dog.busy && pets.dog.speed < .12 && d < beside.dog * 1.45) { if (care.since > .75) touchIt('dog') } else care.since = 0; if (care && care.t > 7) finish()
      }
    } else if (stage === 'offer') {
      { const c = pets.cat.pos, k = 1 - Math.exp(-2.5 * dt), a = Math.max(.01, d); care.dir[0] += ((c.x - walk.pos.x) / a - care.dir[0]) * k; care.dir[1] += ((c.z - walk.pos.z) / a - care.dir[1]) * k } handAt.toArray(care.hand); if (hand.weight > .5) pets.offer(true, care.hand); else pets.offer(true, care.hand)
      if (pets.sniffed > (pets.trust > .6 ? .5 : 1.7)) { pets.trust = Math.max(pets.trust, .55); care.look.high = Math.max(.86, pets.cat.skin.top + .50); touchIt('cat') } else if (care.t > 13) { tell('Not today. It may like you better after a meal.', 3200); finish() }
    } else if (kind === 'robot') {
      if (!care.shake && surveyor.offered) { care.shake = true; finds.find('robot'); hand.do('clasp', { at: () => robot.foot(reachAt), move: v => surveyor.shake(v) }) }
      if (!surveyor.greeting) { finish(); point(true) }
    } else if (care.t > 0 && care.find && hand.weight > .97) { care.find = false; finds.find(kind)
    } else if (care.since > (kind === 'dog' ? 3.4 : 6)) { care.since = 0; if (kind === 'cat') sound.pat(kind); else sound.voice(kind) }
    if (care && d > (stage === 'offer' ? 4.4 : 2.8)) finish()
  }
  // Whatever is held lies still in the grip: it turns with the hand and never by itself.
  const gripFix = new THREE.Quaternion(), inGrip = (v, q) => { v.copy(hand.palm); q.copy(hand.grip).multiply(gripFix) }
  const pickUp = () => { if (hand.busy) return; walk.tend({ high: 1.05, at: v => v.copy(ball.mesh.position), leave: () => {} }); hand.do('take', { ball, then: () => { holding = 'ball'; gripFix.copy(hand.grip).invert().multiply(ball.mesh.quaternion); ball.held = inGrip; walk.tend(null); pets.ready(ball); sound.ball(.3); tell(touch ? 'Tap Throw for a short one. Hold it to throw further.' : 'Tap E for a short throw. Hold it to throw further.', 3600) } }) }
  const pickStone = t => { if (hand.busy) return; walk.tend({ high: 1.0, at: v => v.copy(t.p), leave: () => {} }); hand.do('take', { ball: { mesh: { position: t.p } }, then: () => { holding = 'stone'; gripFix.setFromEuler(new THREE.Euler(.2, .4, .1)); skim.take(inGrip); walk.tend(null); sound.tap(t.p.x, t.p.z); tell('Hold to throw harder. Low and flat over the water.', 3600) } }) }
  // A tap is an easy toss. Holding on draws the arm back, for a little under a second, and the throw goes further.
  let drawn = 0, threw = 0
  const drawBack = () => { if (holding && hand.weight > .9 && hand.kind === 'take' && !drawn) drawn = performance.now() }
  const letFly = () => { if (!drawn) return; const k = THREE.MathUtils.clamp((performance.now() - drawn - 130) / 820, 0, 1); drawn = 0; toss(k * (2 - k)) }
  const toss = (k = .4) => {
    const what = holding, back = hand.draw; holding = false; threw = performance.now(); hand.do('throw', { back, then: () => {
      camera.getWorldDirection(sv); const up = sv.y, m = THREE.MathUtils.lerp; sound.whoosh()
      if (what === 'stone') { const v = m(6.2, 14.5, k); skim.throw(sv.setY(0).normalize().multiplyScalar(v).setY(THREE.MathUtils.clamp(.35 + up * v * .8, -1.6, 5))); return }
      const lift = Math.max(0, up); ball.throw(sv.setY(0).normalize().multiplyScalar(m(4.2, 14.5, k) * (1 - lift * .25)).setY(m(1.9, 3.5, k) + lift * 4)); pets.fetch(ball)
    } })
  }
  // After saying hello the robot waits a moment, in case there is something it should look at.
  let pointing = 0; const point = v => { pointing = v ? 15 : 0; surveyor.listen(v); if (v) tell(touch ? 'It is waiting. Look at something and tap Survey This.' : 'It is waiting. Look at something and press E to have it surveyed.', 4600) }
  const known = [], hitAt = new THREE.Vector3(), along = new THREE.Vector3(), aimed = { p: hitAt, use: 'Survey This', action: 'point', key: 'sand' }
  function lookFor() {
    camera.getWorldDirection(along); const o = camera.position, at = (k, v) => v.copy(o).addScaledVector(along, k); let far = 14, key = null
    for (let k = .8; k < 14; k += .22) { at(k, hitAt); if (hitAt.y < U.uLevel.value) { key = 'sea'; far = k; break } if (places.solid(hitAt.x, hitAt.y, hitAt.z)) { const s_ = places.top(hitAt.x, hitAt.z); key = s_.name === 'Ruin' ? 'stone' : s_.name && hitAt.y > terrain.heightAt(hitAt.x, hitAt.z) + .1 ? 'wood' : 'sand'; far = k; break } if (hitAt.y < 7 && trees.some(([x, z]) => Math.hypot(x - hitAt.x, z - hitAt.z) < .55)) { key = 'tree'; far = k; break } }
    if (!key) { key = along.y > .12 ? 'sky' : 'far'; far = 9 } let best = far + .8
    for (const q of known) { const p = q.at ? q.at() : q.p, dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, k = dx * along.x + dy * along.y + dz * along.z; if (k < .8 || k > (q.far || 14) || k > best) continue; const off = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - k * k)); if (off < q.r) { best = k; far = k; key = q.key } }
    at(far, hitAt); aimed.key = key; return aimed
  }
  function sendRobot() {
    const { x, y, z } = hitAt, p = surveyor.pos, free = walk.open(.02, .10, 1.0), high = ['sky', 'balloon', 'far'].includes(aimed.key), want = high ? .3 : aimed.key === 'sea' ? 2.2 : 1.45, from = Math.atan2(p.x - x, p.z - z); let at = null
    for (const r of [want, want + .7, want + 1.6, want + 3]) { for (const a of [0, .4, -.4, .8, -.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6, 3.14]) { const X = x + Math.sin(from + a) * r, Z = z + Math.cos(from + a) * r, s_ = places.top(X, Z); if (s_.name !== 'Ruin' && free(X, Z, s_.y, s_.name)) { at = [X, Z]; break } } if (at) break }
    if (Math.random() < .7) hunt(p); point(false); surveyor.study({ at: at || [p.x, p.z], look: [x, y, z], key: aimed.key })
  }
  // Filling the bowl: step up to it, bend down, and pour a scoop of food that patters into it.
  let feedAt = null; const bowlAt = P('bowl') && new THREE.Vector3(P('bowl')[0], data.places.actions.find(a => a.action === 'bowl').at[2] - .12, P('bowl')[1])
  function feed() {
    if (feedAt || hand.busy || !bowlAt) return; const d = Math.hypot(bowlAt.x - walk.pos.x, bowlAt.z - walk.pos.z), k = .60 / Math.max(.01, d); feedAt = { t: 0, on: false, done: false, x: walk.pos.x, z: walk.pos.z }
    walk.tend({ high: .96, at: v => v.copy(bowlAt), leave: () => { feedAt = null; hand.end() } }); if (d > .68 || d < .50) walk.walkTo(bowlAt.x + (walk.pos.x - bowlAt.x) * k, bowlAt.z + (walk.pos.z - bowlAt.z) * k)
  }
  function feeding(dt) {
    food.update(dt, pets.bowl); if (!feedAt) return; const f = feedAt; f.t += dt; const d = Math.hypot(bowlAt.x - walk.pos.x, bowlAt.z - walk.pos.z)
    if (!f.on && (d < .74 && walk.speed < .25 && f.t > .25 || f.t > 2.2)) { f.on = true; walk.stop(); sound.scoop(); hand.do('pour', { at: bowlAt, scoop: food, start: () => food.pour(k => sound.kibble(bowlAt.x, bowlAt.z, k)), then: () => { pets.fill(); f.done = true; tell('The cat will have heard that.') } }) }
    if (f.done && !hand.busy || f.t > 9) { feedAt = null; walk.tend(null) }
  }
  // What works by a switch is pressed on its switch, from the front. Something round, like the lamp, is touched on whichever side the visitor stands.
  const press = (t, then) => {
    const b = t.button; if (!b) return reachFor(t.p, then); const q = b.p.clone(); if (!b.round) return reachFor(q, then, [q.x + b.n.x * .60, q.z + b.n.z * .60])
    const dx = walk.pos.x - q.x, dz = walk.pos.z - q.z, d = Math.hypot(dx, dz) || 1; q.x += dx / d * b.round; q.z += dz / d * b.round; reachFor(q, then)
  }
  // The otter keeps to the water between the jetty and the ruin, and to the sand beside it.
  const shoreAt = lv => {
    const pool = [], banks = []; for (let x = 4; x < 22; x += .8) for (let z = -13; z < 13; z += .8) if (terrain.heightAt(x, z) < lv - .22 && !inWay(x, z)) pool.push([x, z])
    const clear = (x, z, p) => { for (let k = 1; k < 12; k++) if (inWay(x + (p[0] - x) * k / 12, z + (p[1] - z) * k / 12)) return false; return true }
    for (let x = 3; x < 20; x += .7) for (let z = -5; z < 12; z += .7) { const h = terrain.heightAt(x, z) - lv; if (h < -.02 || h > .22 || places.top(x, z).name || inWay(x, z) || !edge.inside(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some(k => inWay(x + Math.cos(k * .785) * 1.3, z + Math.sin(k * .785) * 1.3))) continue; const w = pool.map(p => [Math.hypot(p[0] - x, p[1] - z), p]).filter(q => q[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 6).find(q => clear(x, z, q[1])); if (w) banks.push({ x, z, wx: w[1][0], wz: w[1][1] }) }
    return { pool, banks }
  }, shores = [shoreAt(0), shoreAt(.26)], shore = () => shores[U.uLevel.value > .13 ? 1 : 0]
  await breathe()
  const otter = createOtter(data.creatures.otter, { terrain, blocked: inWay, shore, lights: data.places.lamps.map(l => [l[0], -l[1]]), hooks: { splash: (p, v) => sound.splash(p.x, p.z, v), chirp: (p, sharp) => sound.otter(p.x, p.z, sharp), seen: (x, z) => { const a = walk.pos, h = a.y + 1.4, n = 10, g = terrain.heightAt(x, z) + .25; for (let k = 1; k < n; k++) { const t = k / n; if ((places.relief.top(a.x + (x - a.x) * t, a.z + (z - a.z) * t) ?? -9) > h + (g - h) * t || solids.some(([p, q, r]) => r > .5 && Math.hypot(a.x + (x - a.x) * t - p, a.z + (z - a.z) * t + q) < r && h + (g - h) * t < .9)) return false } return true }, rolled: () => { if (seesOtter(10)) finds.find('otterland') } } }); scene.add(otter.object)
  const seesOtter = r => { const d = Math.hypot(otter.pos.x - walk.pos.x, otter.pos.z - walk.pos.z); return d < r && !otter.hidden && onScreen(otter.pos) }, onScreen = (p, k = .95) => { sv.set(p.x, p.y + .1, p.z).project(camera); return sv.z < 1 && Math.abs(sv.x) < k && Math.abs(sv.y) < k }
  egret = createHeron(data.creatures.egret, terrain, shallows, { top: (x, z) => Math.max(places.top(x, z).y, trees.some(([p, q]) => Math.hypot(p - x, q - z) < 1.6) ? 4.5 : -9), fly: p => sound.wings(p.x, p.z), splash: (x, z) => { ring(x, z); sound.splash(x, z, .4); if (Math.hypot(x - walk.pos.x, z - walk.pos.z) < 16 && onScreen(egret.pos)) finds.find('heron') } })
  scene.add(pets.dog.object, pets.cat.object, egret.object, egret.fish); puddles.adopt(pets.dog); puddles.adopt(pets.cat)

  // Everything that can be opened or used. A thing that offers both shows both.
  await breathe()
  const finds = createAchievements(document.body, { sound }); finds.onChange = () => set('finds', `${finds.count} of ${finds.total}`); finds.onChange(); finds.onShow = v => { document.body.classList.toggle('listing', v); walk.pause(v) }; el('finds').onclick = () => finds.show()
  const V3 = a => new THREE.Vector3(a[0], a[2], -a[1])
  const targets = journals.books.map(b => ({ p: b.p, label: 'Read Field Journal', book: b, reach: 2.2, front: b.side }))
  for (const u of units.units) targets.push({ p: u.p, label: u.open, record: u.record, unit: u, reach: 2.9, low: u.p.y - places.top(u.p.x, u.p.z).y < .95 })
  for (const a of data.places.actions || []) { const p = V3(a.at), same = targets.find(t => t.p.distanceTo(p) < .35); const b = a.press, button = b && { p: V3(b.at), round: b.round, n: new THREE.Vector3(Math.sin(b.facing), 0, Math.cos(b.facing)) }; if (same) Object.assign(same, { use: a.label, action: a.action, place: a.place, first: 'open' }); else targets.push({ p, use: a.label, action: a.action, place: a.place, button, front: button && !button.round && button.n, reach: a.action === 'bowl' ? 2.0 : 2.7 }) }
  targets.push({ p: new THREE.Vector3(), label: 'Open Survey Log', use: 'Say hello', action: 'robot', reach: 2.4, bot: surveyor }, { p: ball.mesh.position, use: 'Pick up the ball', action: 'ball', reach: 1.5, ball: true })
  for (const k of ['dog', 'cat']) targets.push({ p: new THREE.Vector3(), get use() { return k === 'cat' && pets.trust < .6 ? 'Hold out a hand' : `Pet the ${k}` }, action: k, reach: k === 'cat' ? 2.9 : 2.1, pet: pets[k] })
  targets.push({ p: new THREE.Vector3(), use: 'Watch quietly', action: 'otter', reach: 13, far: otter }, { p: new THREE.Vector3(), use: 'Hold Still, It Is Hunting', action: 'heron', reach: 15, far: egret })
  const seats = data.places.seats || [], seatOf = n => { const q = seats.find(e => e.place === n); return q && { x: q.at[0], y: q.at[2], z: -q.at[1], yaw: q.facing } }, fireAt = data.places.fires[0] ? [data.places.fires[0][0], data.places.fires[0][2], -data.places.fires[0][1]] : [0, 0, 0]
  // Company by the fire, the sea in front of the red chair, the bell on the pier, and flat stones by the water.
  const company = createCompany({ fire: fireAt, seat: seatOf('Camp fire'), pets, surveyor, walk, sound, hand, terrain, hooks: { shared: () => finds.find('share') } })
  const offshore = createOffshore({ seat: seatOf('Ruin fragment'), sound, make: data.creatures.otter, birds: () => { birds.up(24, -30); sound.wings(19, -18, .8) }, hooks: { road: (x, z) => kings.shoo(x, z, 2.2), dark: () => after(), ending: () => finds.has('pages'), seen: k => { finds.find(k === 'light' ? 'light' : 'sea'); if (k === 'light') tell('A light. Someone is out there.', 5200) } } }); offshore.lit = finds.has('light')
  const bell = createBell([22.557, 9.145], 1.98, [22.75, 7.6]), farBell = offshore.far.position
  const skim = createSkimmers(terrain, STONES.map(([x, z]) => [x, z, places.top(x, z).y]), { hit: (p, n) => { sound.skip(p.x, p.z, n) }, done: n => { if (n >= 2) tell(n === 2 ? 'Twice.' : `${n} times.`, 1900); if (n >= 5) finds.find('skip') } })
  // Found by whoever leaves the paths. When both have been, the radio has something to say.
  let gaze = null; const watchOver = (o, high) => { gaze = { o, high, on: false } }
  const both = () => { if (finds.has('model') && finds.has('old') && !finds.has('words')) setTimeout(() => tell('Back at the hut, the radio has started to crackle.', 5200), 5600) }
  const model = createModelTown({ ...TOWN, terrain, sound, hooks: { done: () => { finds.find('model'); both() } } })
  const oldbot = createOldRobot({ ...OLDBOT, terrain, sound, tall: () => Math.min(1, camera.aspect * .92), hooks: { frame: f => tell(f.say, 4300), done: () => { finds.find('old'); both() } } }); oldbot.seen = finds.has('old')
  const dwellers = createCrabs(terrain, () => false, { homes: [[.72, -.55], [-.70, -.62], [.95, .10], [-.92, .25], [.55, .95], [-.40, 1.02], [.15, -1.10], [-1.15, -.30]].map(([a, b]) => [OLDBOT.at[0] + a, OLDBOT.at[1] + b]), at: (x, z) => terrain.heightAt(x, z) })
  // Red cloth: on trunks beside the way [x, y, z, facing], and on sticks where a way begins [x, z, facing].
  const ribbons = createRibbons([[-12.48, 3.07, 12.80, -2.74], [-14.02, 3.08, 10.04, 1.27], [-17.45, 3.14, 2.39, 1.58], [.10, 1.94, -21.61, 3.08], [-2.16, 2.19, -21.25, -2.44], [-1.35, 2.19, -23.01, .60], [-6.35, 2.29, -20.59, 1.10]], [[-9.3, 12.3, .9], [-14.5, -1.3, 1.2], [1.2, -16.1, .8], [-3.3, -15.2, .3], [-10.2, 10.6, 1.0]], terrain)
  scene.add(company.group, offshore.group, bell.group, skim.group, model.group, oldbot.group, dwellers.group, ribbons)
  const fireSpot = { p: new THREE.Vector3(fireAt[0], fireAt[1] + .12, fireAt[2]), use: 'Add a Log', action: 'log', reach: 1.9, low: true }
  { const q = .6981 + .25; targets.push(fireSpot, { p: V3([-8.682, 1.842, 2.55]), use: 'Tune the Radio', action: 'radio', reach: 2.4, front: new THREE.Vector3(Math.sin(q), 0, Math.cos(q)), button: { p: V3([-8.662, 1.790, 2.49]), n: new THREE.Vector3(Math.sin(q), 0, Math.cos(q)) } }, { p: bell.p, use: 'Ring the Bell', action: 'bell', reach: 2.4, front: bell.n, button: { p: bell.p, n: bell.n } }, ...skim.spots.map(p => ({ p, use: 'Pick Up a Flat Stone', action: 'stone', reach: 1.6, low: true }))) }
  for (const u of units.units) known.push({ p: u.p, r: .45, key: 'tablet' }); for (const b of journals.books) known.push({ p: b.p, r: .25, key: 'journal' }); for (const l of data.places.lamps) if (l[3] > .5) known.push({ p: V3(l), r: .16, key: 'lamp' })
  targets.push({ p: model.p, off: model, get use() { return model.label }, action: 'model', reach: 2.3, low: true, front: model.n, button: { p: model.p, n: model.n } }, { p: oldbot.p, off: oldbot, get use() { return oldbot.label }, action: 'old', reach: 2.4, low: true, front: oldbot.n, button: { p: oldbot.p, n: oldbot.n } })
  known.push({ p: model.at, r: 1.0, key: 'model' }, { p: oldbot.p, r: .6, key: 'old' }, { p: fireSpot.p, r: .4, key: 'fire' }, { p: bell.p, r: .2, key: 'bell' }, { at: () => pets.dog.pos, r: .42, key: 'dog' }, { at: () => pets.cat.pos, r: .30, key: 'cat' }, { at: () => otter.pos, r: .5, key: 'otter' }, { at: () => egret.pos, r: .6, key: 'heron' }, { at: () => surveyor.pos, r: .7, key: 'robot' }, { p: V3([-7.08, 4.584, 8.6]), r: 1.6, far: 60, key: 'balloon' }, { p: V3([-8.9, 2.6, 2.9]), r: 1.7, key: 'hut' }); { const c = seatOf('Ruin fragment'); if (c) known.push({ p: new THREE.Vector3(c.x, c.y - .5, c.z), r: .5, key: 'chair' }) } for (const a of data.places.actions || []) { const k = { print: 'printer', tide: 'tanks' }[a.action]; if (k) known.push({ p: V3(a.at), r: .6, key: k }) }
  const prompt = createPrompt(hud, { open: () => act('open'), use: () => act('use'), hold: v => v ? drawBack() : letFly(), touch }), sv = new THREE.Vector3(), eyeAt = new THREE.Vector3(); let spot = null
  let seatName = ''; const sitAt = name => { const s = seatOf(name); if (!s) return; seatName = name; walk.sit(name === 'Camp fire' ? { ...s, tilt: -.26 } : s); document.body.classList.add('seated'); if (name === 'Camp fire') company.sit(); if (name === 'Ruin fragment') offshore.sit() }
  const opened = new Set(), after = () => ['dusk', 'night'].includes(names[look])
  const uses = {
    lamp: t => press(t, () => { hutOn = hutOn ? 0 : 1; sound.click(...P('lamp')); if (hutOn && after()) finds.find('lamp') }), bowl: () => feed(),
    print: t => press(t, () => { if (printer.busy) return; printer.watch(); sound.click(...P('print')); sound.servo(...P('print'), .5); tell('Printing. It lays down one ring at a time.', 3600) }),
    tide: t => press(t, () => { if (!rigs.tide) { rigs.runTide(); sound.tide(...P('tide')); finds.find('tide') } }), scan: t => press(t, () => { if (!rigs.scan) { rigs.runScan(); sound.scan(...P('scan')) } }),
    sit: t => { sitAt(t.place); if (t.place === 'Ruin fragment') finds.find('chair'); else if (after()) finds.find('fire'); tell(touch ? 'Drag to look around. Use the joystick to stand up.' : 'Drag to look around. Press any movement key to stand up.', 4500) }, camera: t => { sitAt(t.place); shoot(true) },
    robot: () => tend('robot'), dog: () => tend('dog'), cat: () => tend('cat'), otter: () => tend('otter'), heron: () => tend('heron'), ball: pickUp, stone: pickStone, point: sendRobot, share: () => company.share(),
    log: () => { if (walk.seated) return company.feed(); const d = Math.hypot(fireAt[0] - walk.pos.x, fireAt[2] - walk.pos.z) || 1, k = 1.12 / d; reachFor(fireSpot.p, () => {}, [fireAt[0] + (walk.pos.x - fireAt[0]) * k, fireAt[2] + (walk.pos.z - fireAt[2]) * k], then => company.feed(then)) },
    // Stroking the dog from the seat, where it lies.
    lapdog: () => { if (care || hand.busy) return; care = { kind: 'dog', t: 0, since: 0, stage: 'touch', look: { at: v => { v.copy(lookAt) }, leave: () => finish(true) } }; headOf('dog', lookAt); walk.tend(care.look); touchIt('dog') },
    radio: t => press(t, () => { const heard = finds.has('model') && finds.has('old'); const first = heard && !finds.has('words'); sound.dial(-8.682, -1.842, first ? 'voice' : undefined); if (first || heard && sound.station === 'voice') { tell('Low water at six.', 2600); setTimeout(() => { tell('We are still here.', 5200); finds.find('words') }, 3000); return } tell({ music: 'An old tune.', tide: 'Tide readings. The last note follows the water.', voice: 'Someone is talking. Too faint to follow.', off: 'Off.' }[sound.station] || '', 2600) }),
    // Eyes stay on it for as long as something happens, or until the visitor walks on.
    model: t => { if (!model.busy) press(t, () => { sound.click(model.p.x, model.p.z); model.use(); watchOver(model, 1.62) }) },
    old: t => { if (!oldbot.busy) press(t, () => { sound.click(oldbot.p.x, oldbot.p.z); oldbot.wake(); watchOver(oldbot, 1.5) }) },
    bell: t => press(t, () => { bell.strike(); sound.bell(bell.p.x, bell.p.z); pets.hark(bell.p, 3); setTimeout(() => { sound.bell(farBell.x, farBell.z, true); pets.hark(farBell, 5); setTimeout(() => { tell('Another bell, a long way off.', 3600); finds.find('bell') }, 900) }, 3600) })
  }
  function act(kind) {
    if (device.isOpen || link.active || reaching) return false
    if (holding || performance.now() - threw < 350) return true // a throw is let go of, see drawBack
    if (kind === 'use' && care) { hand.more(3.5); return true }
    if (!spot) return false
    if (kind === 'open' && spot.book) { readBook(spot.book); return true }
    if (kind === 'open' && spot.bot) { openLog(); return true }
    if (kind === 'open' && spot.record) { openTablet(spot.unit); opened.add(spot.record); if (['xuno', 'photography', 'artworks', 'architecture', 'about'].every(r => opened.has(r))) finds.find('places'); return true }
    if (kind === 'use' && spot.action) { uses[spot.action]?.(spot); return true }
    return false
  }
  // The lens runs from wide to telephoto. Nothing is saved; it is only for looking.
  const finder = createViewfinder(hud, () => shoot(false), touch && (mm => { shot.zoomed = true; lens = mm; finder.lens(lens, touch); zoom() }))
  function shoot(v) {
    if (device.isOpen || v === shooting) return
    shooting = v; document.body.classList.toggle('shooting', v); finder.show(v); shot.zoomed = false; wheel = v ? d => { shot.zoomed = true; lens = THREE.MathUtils.clamp(lens * Math.exp(-d * .0012), 16, 135); finder.lens(lens, touch); zoom() } : null
    if (v) { lens = 35; finder.lens(lens, touch); frameShot(); shot.on = true; shot.t = 0; kings.visit(8, shot.yaw + Math.PI / 2 - .35) } else { shot.on = false; walk.fine = 1; kings.visit(null); if (walk.seated) walk.stand() } resize()
  }
  // The picture the tripod was set up for: the kingfisher's stone on the broken lintel, to the right, with the drowned tower and arches behind it.
  const shot = { on: false, t: 0, yaw: 0, tilt: 0, mm: 70, zoomed: false }
  function frameShot() {
    const seat = seats.find(q => q.place === 'Tripod'); if (!seat) return; const tall = innerWidth < innerHeight, half = Math.atan(12 / (shot.mm = tall ? 40 : 70)), wide = Math.atan(Math.tan(half) * innerWidth / innerHeight)
    const dx = PERCH[0] - seat.at[0], dz = PERCH[2] + seat.at[1], d = Math.hypot(dx, dz); shot.yaw = Math.atan2(-dx, -dz) + Math.atan((tall ? .12 : .34) * Math.tan(wide)); shot.tilt = Math.atan2(PERCH[1] + .10 - seat.at[2], d) - Math.atan((tall ? .22 : .30) * Math.tan(half))
  }
  // The view glides to that picture by itself. The visitor can look elsewhere, and coming back near it lets it settle again.
  function holdShot(dt) {
    shot.t += dt; const off = Math.hypot(Math.atan2(Math.sin(shot.yaw - walk.yaw), Math.cos(shot.yaw - walk.yaw)), shot.tilt - walk.tilt)
    if (walk.quiet > shot.t) { walk.ease(shot.yaw, shot.tilt, 1 - Math.exp(-(calm ? 12 : 2.2) * dt)); if (!shot.zoomed) { const k = lens; lens = THREE.MathUtils.damp(lens, shot.mm, calm ? 20 : 1.7, dt); if (Math.abs(k - lens) > .02) { finder.lens(lens, touch); zoom() } } }
    else if (walk.quiet > .35 && off < .10) walk.ease(shot.yaw, shot.tilt, 1 - Math.exp(-2.4 * dt))
    walk.fine = THREE.MathUtils.clamp(35 / lens, .25, 1); finder.framed(off < .02 && Math.abs(lens - shot.mm) < 12)
  }
  el('shoot').onclick = () => shoot(true)
  // The map and the names of all places, for a while or until asked again.
  // The first look round after the greeting is a gift: asking for the map during it keeps the map up instead of closing it.
  let survey = 0, greeted = false; const small_ = () => innerWidth < 760 || innerHeight < 500 && touch, map = createMap(hud, terrain, edge, data.places.places, small_), findPlaces = () => { survey = survey > 0 && !greeted ? 0 : 14; greeted = false; document.body.classList.remove('hello'); map.show(survey > 0) }
  el('places').onclick = () => findPlaces()
  const restart = () => { if (shooting) shoot(false); walk.restart(); lite() }; el('again').onclick = restart
  if (touch) createTouch(hud, { duck: () => duck(), stick: (x, y) => { walk.setStick(x, y) }, jump: () => walk.jump() })
  hud.append(Object.assign(document.createElement('i'), { className: 'dot' }))

  const throwing = { p: new THREE.Vector3(), use: 'Throw', action: 'toss' }
  function aimAt(w, h) {
    let best = null, score = 9; const seated = walk.seated
    // From the seat by the fire: whoever has come over, and the fire itself.
    if (seated && seatName === 'Camp fire' && !care && !hand.busy && !device.isOpen && !link.active) for (const s of [company.offer, fireSpot]) { if (!s || s === fireSpot && company.hot) continue; sv.copy(s.p); sv.y += s.up || 0; eyeAt.copy(sv); sv.project(camera); if (sv.z > 1 || Math.abs(sv.x) > (s === fireSpot ? .95 : 1.5) || Math.abs(sv.y) > 1.15) continue; const k = Math.hypot(sv.x, sv.y) + (s === fireSpot ? .22 : 0) + (s.action === spot?.action ? -.12 : 0); if (k < score) { score = k; best = s.up ? { ...s, p: eyeAt.clone(), key: s.action } : s } }
    if (pointing > 0 && !seated && !device.isOpen && !link.active && !care) best = ticks % 3 && spot === aimed ? aimed : lookFor()
    else     if (!device.isOpen && !link.active && !reaching && !feedAt && !seated && !shooting && !care && !holding && !walk.tending) for (const s of targets) {
      if (s.bot) { s.p.copy(s.bot.pos); s.p.y += .7; if (s.bot.greeting) continue }
      if (s.front && (walk.pos.x - s.p.x) * s.front.x + (walk.pos.z - s.p.z) * s.front.z < .1) continue // it is used from the front
      if (s.action === 'stone' && (s.p.y < U.uLevel.value || skim.flying)) continue
      if (s === fireSpot && company.hot || s.off?.busy) continue
      if (s.ball && (!ball.still || ball.held || pets.playing)) continue
      if (s.pet) { s.p.copy(s.pet.pos); s.p.y += s.pet.size * 1.45; if (walk.speed > 2.9) continue }
      if (s.far) { if (s.far.hidden) continue; s.far.head(s.p) }
      const d = Math.hypot(walk.pos.x - s.p.x, walk.pos.z - s.p.z); if (d > s.reach) continue
      sv.copy(s.p).project(camera)
      // Something at your feet counts even when you are not looking straight down at it.
      const under = s.book && (sv.z > 1 || Math.abs(sv.y) > .8), low_ = s.pet || s.ball || s.bot || s.low || under; if (low_) { const g = Math.atan2(-(s.p.x - walk.pos.x), -(s.p.z - walk.pos.z)) - walk.yaw; if (Math.cos(g) < .72) continue; sv.set(Math.sin(g) * 1.2, under ? .8 : 0, 0) } else if (sv.z > 1 || Math.abs(sv.x) > .92 || Math.abs(sv.y) > .95) continue
      if (places.clear(eyeAt.copy(walk.pos).setY(walk.pos.y + 1), s.p) < s.p.distanceTo(eyeAt) - .75) continue
      const k = (s.far ? 4 + d * .2 : d) + (s === spot ? -.4 : 0) + Math.hypot(sv.x, sv.y) * 1.7 + (s.pet ? .3 : 0); if (k < score) { score = k; best = s }
    }
    if (holding) { best = throwing; best.p.copy(camera.position).addScaledVector(camera.getWorldDirection(sv), 2) }
    if (best?.key && best.key === spot?.key && best !== aimed) spot.p.copy(best.p); else if (best !== spot) { spot = best; prompt.set(spot); el('tags').classList.toggle('quiet', !!spot) }
    if (spot) { sv.copy(spot.p).project(camera); prompt.at(THREE.MathUtils.clamp((sv.x + 1) / 2 * w, 40, w - 40), THREE.MathUtils.clamp((1 - sv.y) / 2 * h, 96, h - (touch ? w < 760 && spot.label && spot.use ? 268 : 226 : 90)), sv.x > (w < 760 ? -.05 : .35)) }
  }
  // One key for everything in reach. Where a thing offers two, a tap does the first and holding the key does the other.
  let held = null; const interact = () => {
    if (device.isOpen || link.active || reaching) return; if (shooting) return shoot(false); if (holding) return drawBack(); if (walk.seated && !spot && !care) return walk.stand()
    if (care || !spot?.label || !spot.use) return act(care || spot?.use ? 'use' : 'open')
    const s = spot, first = s.first || 'use', other = first === 'use' ? 'open' : 'use'; clearTimeout(held?.id); held = { s, first, id: setTimeout(() => { held = null; if (spot === s) act(other) }, 420) }
  }
  if (!touch) { canvas.addEventListener('pointerdown', drawBack); addEventListener('pointerup', letFly) }
  addEventListener('blur', () => { drawn = 0 })
  addEventListener('keyup', e => { if (e.key.toLowerCase() === 'e' && drawn) return letFly(); if (e.key.toLowerCase() !== 'e' || !held) return; const h = held; held = null; clearTimeout(h.id); if (spot === h.s) act(h.first) })
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    const k = e.key.toLowerCase()
    if (greet.open) { if (k === 'enter' && !e.target.closest?.('a, button')) greet.close(); return }
    if (k === 'e') interact(); else if (k === 'x') duck(); else if (k === 'k') controls.toggle(); else if (k === 'l') el('light').click(); else if (k === 't') el('tide').click(); else if (k === 'h') document.body.classList.toggle('bare'); else if (k === 'c') shoot(!shooting)
    else if (k === 'escape' && shooting) shoot(false); else if (k === 'u') mute(); else if (k === 'r') restart(); else if (k === 'm') findPlaces(); else if (k === 'j') finds.show()
  })

  let ratio = Math.min(devicePixelRatio, low ? 1.25 : 1.35)
  function resize() {
    const w = innerWidth, h = innerHeight
    ratio = Math.min(ratio, Math.sqrt((low ? 1.0e6 : 1.6e6) / (w * h)))
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); film.resize(Math.round(w * ratio), Math.round(h * ratio))
    camera.aspect = w / h; zoom()
  }
  function zoom() {
    const w = innerWidth, h = innerHeight; camera.fov = shooting ? 2 * Math.atan(12 / lens) * 57.2958 : w < h ? 70 : 60; camera.updateProjectionMatrix()
  }
  addEventListener('keydown', e => { if (e.key === 'p') el('stats').hidden = !el('stats').hidden })
  addEventListener('resize', resize); resize(); walk.snap()

  // Savings for devices that cannot keep up. Each is tried on its own, and taken back if it made no real difference.
  const shrink = k => { let was = 1; return { on: () => { was = ratio; ratio = Math.max(.7, ratio * k); resize() }, off: () => { ratio = was; resize() } } }, far = reach
  const steps = [shrink(.85), { on: () => air.save(true), off: () => air.save(false) }, { on: () => { water.setMirror(4); reach = 20 }, off: () => { water.setMirror(3); reach = far } }, shrink(.88), { on: () => { reach = 14 }, off: () => { reach = 20 } }, { on: () => water.setMirror(0), off: () => water.setMirror(4) }]
  let trial = null, kept = 0, idle = 0, timing = false  // no savings while the panel is measuring
  const pace = ms => {
    if (timing) return
    if (trial) {
      if (++trial.n < 3) return
      if (ms > trial.ms * .955) { trial.step.off(); idle++; if (!trial.step.again) { trial.step.again = true; steps.push(trial.step) } } else kept++ // a busy moment can hide the gain, so each gets one more chance
      trial = null; slow = 0; return
    }
    slow = ms > 21.5 ? slow + 1 : 0
    if (slow === 2 && steps.length) { trial = { step: steps.shift(), ms, n: 0 }; trial.step.on(); slow = 0 }
  }
  for (const [o, reach, size] of [[person.object, 9, 1.75], [pets.dog.object, low ? 5 : 9, 1.0], [pets.cat.object, low ? 4 : 7, .65], [otter.object, low ? 5 : 8, .95], [egret.object, low ? 5 : 10, 1.3], ...kings.birds.map(b => [b.o, low ? 3 : 6, .4])]) if (o) detail.body(o, reach, size)
  // Whoever stands up on dry land cannot be seen in the sea, so the sea does not draw them.
  const wetFeet = [[pets.dog.object], [pets.cat.object], [person.object], [robot.object]].map(([o]) => ({ o, l: [], on: true })); for (const w of wetFeet) w.o.traverse(q => { if (q.isMesh && q.layers.mask === 1) w.l.push(q) })
  const seaSees = () => { for (const w of wetFeet) { const on = terrain.heightAt(w.o.position.x, w.o.position.z) < U.uLevel.value + .30; if (on !== w.on) { w.on = on; for (const q of w.l) q.layers.set(on ? 0 : 1) } } }
  const nearer = (a, b) => camera.position.distanceToSquared(a) < camera.position.distanceToSquared(b)
  // Development panel, loaded only when asked for.
  let panel = null; const openPanel = async () => {
    document.exitPointerLock?.(); if (panel) { panel.toggle(); return }
    const t = await import('./fx.js'); panel = t.createAtmospherePanel({ film, air, LOOKS, names, look: () => names[look], choose: n => { look = names.indexOf(n); setLook(n); set('light', hour(n)) }, bench, note: t => tell(t, 1400) })
  }
  addEventListener('keydown', e => { if (e.target.closest?.('input')) return; if (e.key === '`' || e.key === '~') openPanel(); else if (e.key.toLowerCase() === 'b' && panel?.shown) panel.flip() })
  // Every effect on its own against the same picture without any, from the starting point, at the present size.
  async function bench(say) {
    const keep = { p: walk.pos.clone(), yaw: walk.yaw, tilt: walk.tilt, every: water.every, fx: structuredClone(film.fx), air: structuredClone(air.values), look, compare: film.compare }, wait = () => new Promise(r => requestAnimationFrame(r)), gpu = film.timer.ok, gl = renderer.getContext(), px = new Uint8Array(4)
    timing = true; renderer.setAnimationLoop(null); film.compare = 0; look = names.indexOf('dusk'); setLook('dusk'); walk.place(start[0], -start[1]); walk.face(.117); walk.snap(); water.every = 0
    const all = v => { for (const o of [film.fx, air.values]) for (const k in o) o[k].on = v; film.apply(); air.apply() }
    const measure = async what => {
      const got = []; for (let i = 0; i < 6; i++) { frame(performance.now(), 1 / 60); await wait() }
      if (gpu) { film.timer.watch(what, v => got.push(v)); for (let i = 0; i < 300 && got.length < 26; i++) { frame(performance.now(), 1 / 60); await wait() } film.timer.watch(null) }
      else for (let i = 0; i < 5; i++) { const t = performance.now(); frame(t, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); got.push(performance.now() - t) }
      got.sort((a, b) => a - b); return got.length ? got[got.length >> 1] : NaN
    }
    const rows = [], w = Math.round(innerWidth * ratio), h = Math.round(innerHeight * ratio), put = (n, a, b) => { rows.push(`${n.padEnd(22)}${Number.isFinite(a) ? (b === undefined ? a.toFixed(2) : `${a - b >= 0 ? '+' : ''}${(a - b).toFixed(2)}`).padStart(7) : '      –'} ms`); say(`${w} x ${h}, dusk, starting point\n\n${rows.join('\n')}`) }
    all(false); const f0 = await measure('finish'), w0 = await measure('frame'); put('Finish, tone map only', f0); put('Whole frame, no effects', w0); rows.push('', 'Each on its own, added:')
    for (const [k, n] of [['tone', 'Film colour'], ['split', 'Split tone'], ['saturation', 'Saturation'], ['contrast', 'Contrast'], ['rolloff', 'Highlight roll-off'], ['vignette', 'Vignette'], ['grain', 'Film grain'], ['dither', 'Dithering']]) { film.fx[k].on = true; film.apply(); put(`  ${n}`, await measure('finish'), f0); film.fx[k].on = false; film.apply() }
    film.fx.bloom.on = true; film.apply(); put('  Glow (three passes)', await measure('frame'), w0); film.fx.bloom.on = false; film.apply()
    for (const [k, n] of [['fog', 'Distance haze'], ['clouds', 'Cloud shadows'], ['halos', 'Light glow sprites'], ['contact', 'Contact shadows']]) { air.values[k].on = true; air.apply(); put(`  ${n}`, await measure('frame'), w0); air.values[k].on = false; air.apply() }
    all(true); rows.push('', 'Everything on:'); put('Finish shader, added', await measure('finish'), f0); put('Whole frame, added', await measure('frame'), w0)
    for (const k in keep.fx) Object.assign(film.fx[k], keep.fx[k]); for (const k in keep.air) Object.assign(air.values[k], keep.air[k]); water.every = keep.every; film.compare = keep.compare; look = keep.look; setLook(names[look]); walk.place(keep.p.x, keep.p.z); walk.face(keep.yaw); walk.snap(); film.apply(); air.apply(); last = performance.now(); timing = false; renderer.setAnimationLoop(frame)
    return `${w} x ${h}, dusk, starting point\n${gpu ? 'graphics chip time' : 'whole-frame time, no chip timer'}\n\n${rows.join('\n')}`
  }
  // The map and the names of the places show themselves once, as if M had been pressed, and drift away again.
  const greet = createWelcome(document.body, { calm, onExplore() {
    walk.pause(false); document.body.classList.add('hello'); survey = 8.5; greeted = true; map.show(true); setTimeout(() => document.body.classList.remove('hello'), 14000)
    const u = units.units.find(q => q.id === 'about'); if (u) pets.lead([u.p.x + Math.sin(u.yaw) * .95 + Math.cos(u.yaw) * .62, u.p.z + Math.cos(u.yaw) * .95 - Math.sin(u.yaw) * .62], u.p.toArray())
    tell(touch ? 'Use the joystick to walk. Drag anywhere to look around.' : 'Look around with the mouse and walk with W A S D. Esc frees the mouse.', 6500)
  } })
  // The dog is already there, sitting a few steps ahead and looking up.
  const meet = () => { const y = walk.yaw, x = walk.pos.x - Math.sin(y) * 3.0 + Math.cos(y) * .5, z = walk.pos.z - Math.cos(y) * 3.0 - Math.sin(y) * .5; pets.meet(x, z); greet.show() }
  // Everything is handed to the graphics chip a little at a time, for the same kind of target it will be drawn into, so the first real frame and the first look around do not stall.
  async function warm() {
    const rt = film.target, view = rt.viewport.clone(), due = renderer.shadowMap.needsUpdate, list = []
    renderer.setRenderTarget(rt); const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await ready; await breathe()
    scene.traverseVisible(o => { if ((o.isMesh || o.isPoints || o.isSprite) && o.layers.mask & camera.layers.mask && !water.getObjectById(o.id)) list.push([o, o.layers.mask, o.frustumCulled]) })
    const hidden = []; water.traverse(o => { hidden.push([o, o.layers.mask]); o.layers.mask = 0 }); for (const [o] of list) { o.layers.mask = 0; o.frustumCulled = false }
    renderer.shadowMap.needsUpdate = false; rt.viewport.set(0, 0, 8, 8)
    for (let i = 0; i < list.length;) { const t = performance.now(); do { const part = list.slice(i, i += 6); for (const [o, m] of part) o.layers.mask = m; renderer.setRenderTarget(rt); renderer.render(scene, camera); for (const [o] of part) o.layers.mask = 0 } while (i < list.length && performance.now() - t < 10); loader.progress(.93 + .06 * Math.min(1, i / list.length)); await breathe() }
    for (const [o, m, c] of list) { o.layers.mask = m; o.frustumCulled = c } for (const [o, m] of hidden) o.layers.mask = m
    rt.viewport.copy(view); renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = due
  }
  // Small things are only drawn near whoever is looking.
  const props = [[company.group, fireAt[0], fireAt[2], 17], [bell.group, 22.6, 9, 24], [model.group, ...TOWN.at, 19], [oldbot.group, ...OLDBOT.at, 21], ...skim.group.children.slice(0, STONES.length).map((o, i) => [o, ...STONES[i], 13])]
  function nearby(p) { for (const o of small) o.visible = !o.userData.hide && o.boundingSphere.center.distanceTo(p) - o.boundingSphere.radius < reach; for (const [o, x, z, r] of props) o.visible = Math.hypot(p.x - x, p.z - z) < r }
  let last = performance.now(), stepRing = 0, slow = 0, count = 0, acc = 0, ticks = 0, sat = false, under = 0, woods = 0, seaNear = 0, seaAt = [0, -20]
  // How close the trees and the water are, for the soundscape. Looked up twice a second.
  const listen = () => {
    const { x, z } = walk.seated ? camera.position : walk.pos; let t = 99, s = 40, sx = x, sz = z - 20
    for (const [a, b] of trees) t = Math.min(t, Math.hypot(a - x, b - z))
    for (let r = 1; r < 40; r *= 1.32) { for (let k = 0; k < 10; k++) { const a = k * .6283 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (terrain.heightAt(px, pz) < U.uLevel.value - .05 && r < s) { s = r; sx = px; sz = pz } } if (s < 40) break }
    under = places.covered(x, walk.seated ? camera.position.y - 1.2 : walk.pos.y, z) ? 1 : 0; woods = THREE.MathUtils.clamp(1 - (t - 2) / 12, 0, 1); seaNear = THREE.MathUtils.clamp(1 - s / 26, 0, 1); seaAt = [sx, sz]
  }
  const gustAt = () => { const t = U.uTime.value * .32, { x, z } = walk.pos; return U.uWind.value * (.42 + .34 * Math.sin(t + x * .07 + z * .045) + .24 * Math.sin(t * 2.7 + x * .13 - z * .09)) }
  const stats = el('stats'); stats.hidden = !params.has('stats')
  let rest = false, dips = false
  function frame(now, fixed, blind) {
    // While someone is reading, the shore moves at half rate.
    if (fixed === undefined && device.isOpen && Math.abs(aside - asideTo) < 2 && (rest = !rest)) return
    // Fast screens refresh 120 times a second or more. Half of that looks the same here and keeps the device cool.
    if (fixed === undefined && now - last < 10.5) return
    const dt = fixed ?? Math.min((now - last) / 1000, .05), real = now - last; last = now
    U.uTime.value += dt
    U.uLevel.value = THREE.MathUtils.damp(U.uLevel.value, tide, .7, dt); water.position.y = U.uLevel.value
    walk.update(dt)
    if (dips !== walk.low) { dips = walk.low; document.body.classList.toggle('dips', dips) }
    if (sat !== walk.seated) { sat = walk.seated; if (!sat) { seatName = ''; company.stand(); offshore.stand() } resize(); document.body.classList.toggle('seated', sat) }
    const wade = walk.air ? -1 : U.uLevel.value - walk.foot, dog = pets.dog, cat = pets.cat, name = names[look]
    water.material.uniforms.uBot.value.set(walk.pos.x, walk.pos.z, wade > 0 ? .25 + Math.min(walk.speed, 2) * .5 : 0)
    const wet = wade > .02 || (!walk.air && puddles.at(walk.pos.x, walk.pos.z))
    water.sharp = wade > -.25 && walk.speed > .1 // redrawn more often while someone walks by the water
    if (wet && walk.speed > .4 && U.uTime.value - stepRing > .42) { stepRing = U.uTime.value; ring(walk.pos.x, walk.pos.z) }
    const wind = gustAt(), bump = Math.max(0, 1 - Math.hypot(walk.pos.x - 18.4, walk.pos.z - 6.9) / 3) * Math.min(walk.speed, 3) * .1
    stations.update(dt, wind, U.uLevel.value, bump); rigs.update(dt); horizon.userData.update(dt); units.update(dt, walk.pos, walk.speed < .05); printer.update(dt, walk.pos); feeding(dt); reachOut(dt)
    if (ticks % 40 === 9) units.set({ hour: hour(names[look]), tide: tide ? 'high' : 'low', print: Math.round(printer.share * 20) * 5, tanks: rigs.tide ? 'at high water' : 'growing', robot: units.near(surveyor.pos), dog: units.near(pets.dog.pos) })
    U.uHut.value = THREE.MathUtils.damp(U.uHut.value, hutOn, 9, dt)
    leaves.update(dt, walk.pos); crabs.update(dt, walk.pos); birds.update(dt); pets.update(dt); egret.update(dt, walk.pos, walk.yaw)
    fish.update(dt, walk.pos, [egret.pos, deep.ray.position]); tenants.update(dt, walk.pos); skippers.update(dt, walk.pos); kings.update(dt, walk.pos, name === 'night'); otter.update(dt, walk, pets.dog, name === 'night'); deep.update(dt); surveyor.update(dt); flutter.update(dt, walk.pos, name === 'dusk' || name === 'night' ? 0 : 1); flies.update(dt, { sunset: .75, dusk: 1, night: 1, 'after rain': .3, day: 0 }[name] ?? 0, renderer.domElement.height); vapour.update(renderer.domElement.height); lamplight.update(renderer.domElement.height)
    if (pointing > 0 && (pointing -= dt) <= 0) point(false); hand.draw = THREE.MathUtils.damp(hand.draw, drawn ? (k => k * (2 - k))(THREE.MathUtils.clamp((performance.now() - drawn - 130) / 820, 0, 1)) : 0, drawn ? 16 : 9, dt)
    tending(dt); hand.update(dt); company.update(dt, renderer.domElement.height); offshore.update(dt, renderer.domElement.height); model.update(dt, walk.pos, renderer.domElement.height); if (Math.hypot(walk.pos.x - OLDBOT.at[0], walk.pos.z - OLDBOT.at[1]) < 13) oldbot.near(); if (oldbot.busy && Math.hypot(walk.pos.x - OLDBOT.at[0], walk.pos.z - OLDBOT.at[1]) > 5) oldbot.stop(true); oldbot.update(dt); dwellers.update(dt, walk.pos); if (gaze) { if (!gaze.o.busy) { if (gaze.on) walk.tend(null); gaze = null } else if (!gaze.on && !reaching && !walk.tending) { const g = gaze; g.on = true; walk.tend({ high: g.high, at: v => g.o.look(v), leave: () => { gaze = null } }) } } bell.update(dt); skim.update(dt); ball.update(dt, [{ pos: walk.pos, r: .30, speed: walk.speed }, { pos: dog.pos, r: .30, speed: dog.speed }], () => sound.ball(Math.min(1, .3 + walk.speed * .2)))
    if (survey > 0) { survey -= dt; if (ticks % 3 === 0) map.update(walk.pos, walk.yaw); if (survey <= 0) { map.show(false); greeted = false } }
    // Out at sea, the eyes find what is there and look closer, as they would.
    const spy = sat && !shooting && !calm && walk.quiet > 1.4 && offshore.look(seen); if (spy) { const dx = seen.x - camera.position.x, dz = seen.z - camera.position.z; walk.ease(Math.atan2(-dx, -dz), Math.atan2(seen.y - camera.position.y, Math.hypot(dx, dz)), 1 - Math.exp(-.8 * dt)) }
    // Drawn in a little while a hand is on an animal.
    { const z = THREE.MathUtils.damp(camera.zoom, calm ? 1 : spy ? spy : feedAt?.on ? 1.42 : reaching?.job && reaching.on ? 1.18 : care?.kind === 'otter' || care?.kind === 'heron' ? (q => THREE.MathUtils.clamp(Math.hypot(q.x - walk.pos.x, q.z - walk.pos.z) / 3.1, 1.2, 2.8))(care.kind === 'otter' ? otter.pos : egret.pos) : care?.stage === 'touch' && care.kind !== 'robot' ? 1.24 : 1, spy ? .9 : 2.2, dt); if (Math.abs(z - camera.zoom) > .0004) { camera.zoom = Math.abs(z - 1) < .002 ? 1 : z; camera.updateProjectionMatrix() } }
    if (shooting) holdShot(dt)
    // By the fire the eyes drift to whoever has come over, unless the visitor is looking somewhere else.
    else if (sat && seatName === 'Camp fire' && !care && walk.quiet > 1.6 && company.look(seen)) { const dx = seen.x - camera.position.x, dz = seen.z - camera.position.z; walk.ease(Math.atan2(-dx, -dz), Math.atan2(seen.y - camera.position.y, Math.hypot(dx, dz)) + .16, 1 - Math.exp(-(calm ? 8 : .9) * dt)) }
    aside = THREE.MathUtils.damp(aside, asideTo, calm ? 60 : 6, dt)
    if (aside > .5) camera.setViewOffset(innerWidth, innerHeight, aside / 2, 0, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset()
    camera.updateMatrixWorld()
    if (blind) return
    person.whole(true); person.object.visible = !walk.seated
    cast([{ object: person.object, reach: 1.25, lift: .9 }, { object: dog.object, reach: .62, lift: .34 }, { object: cat.object, reach: .42, lift: .20 }, nearer(surveyor.pos, otter.pos) ? { object: robot.object, reach: .95, lift: .55 } : { object: otter.object, reach: .78, lift: .12 }], camera); puddles.draw(renderer, camera); const out = walk.away > .45; person.hands = !out && walk.tilt < -.42; sides(person.hands); person.whole(out); air.stand([[walk.pos, .42], [dog.pos, .46], [cat.pos, .27], [surveyor.pos, .62], [otter.pos, .34]]); person.object.visible = !walk.seated && !(walk.away > .02 && walk.away < .8)
    // Quiet things that only need someone to be in the right place.
    if (ticks % 20 === 7) {
      const p = walk.pos, night = after(), [ex, ez] = [23.18, 7.46], room = T2(-8.95, -.75)
      if (Math.hypot(p.x - ex, p.z - ez) < 1.5) finds.find('jetty'); if (walk.low && Math.hypot(p.x - room[0], p.z - room[1]) < 1.9) finds.find('room')
      if (night && verge.some(([a, b]) => Math.hypot(a - p.x, b - p.z) < 3.4)) finds.find('flies'); if (otter.asleep && seesOtter(9)) finds.find('sleep')
      if (diving && diving.state !== 'sit') { if (p.distanceTo(diving.o.position) < 18 && onScreen(diving.o.position)) finds.find('king') }
      if (shooting && lens >= 70 && [egret.pos, ...kings.birds.map(b => b.o.position)].some(q => p.distanceTo(q) < 40 && onScreen(q, .5))) finds.find('lens')
    }
    if (ticks % 15 === 3) seaSees()
    if (ticks % 30 === 0) listen(); if (ticks % 6 === 0) sound.update(dt * 6, { at: { x: walk.pos.x, z: walk.pos.z, yaw: walk.yaw }, gust: wind, trees: woods, sea: seaNear, seaAt, rain: name === 'after rain', dark: name === 'dusk' || name === 'night', night: name === 'night', lamp: U.uHut.value, look: name, seated: walk.seated, under, tide: U.uLevel.value })
    if (ticks % 12 === 0) { walkAt.copy(walk.seated ? camera.position : walk.pos); terrain.detail(walkAt, low ? 7 : 10); detail.update(walkAt) } if (ticks++ % 12 === 0) nearby(walk.pos)
    renderer.info.reset(); film.render(scene, camera, U.uTime.value)
    tags(walk.pos, camera, innerWidth, innerHeight, survey > 0, map.box, small_()); aimAt(innerWidth, innerHeight)
    if (fixed !== undefined) return
    // Lower the resolution if the device cannot keep up.
    if (device.isOpen) { acc = count = 0; return }
    acc += real; if (++count === 40) {
      const ms = acc / count; acc = count = 0
      pace(ms)
      if (!stats.hidden) stats.textContent = `${Math.round(1000 / ms)} fps\n${(renderer.info.render.triangles / 1e6).toFixed(2)}M triangles\n${renderer.info.render.calls} draws\n${ratio.toFixed(2)}x resolution\n${kept} savings on, ${idle} made no difference`
    }
  }
  renderer.info.autoReset = false
  if (params.has('test')) { window.shore = { buildTown, lampPoints, solid, POSES, findPath, places, model, oldbot, ribbons, company, offshore, bell, skim, point, sendRobot, lookFor, aimed, drawBack, letFly, askedFor, get spot() { return spot }, get holding() { return holding }, interact, meet, journals, readBook, units, printer, openTablet, reachFor, get reaching() { return reaching }, link, feed, film, air, bench, THREE, detail, inWay, otter, finds, greet, shores, names, onScreen, hand, tend, pickUp, toss, get care() { return care }, T, T2, rel, surveyor, tenants, skippers, kings, deep, weed, aim: () => { camera.updateMatrixWorld(); aimAt(innerWidth, innerHeight) }, pets, egret, fish, flutter, flies, ball, rigs, prints, person, robot, stations, sound, targets, shoot, act, uses, vapour, setLookAt: i => { look = i; setLook(names[i]) }, scene, crabs, leaves, device, puddles, water, edge, frame, walk, camera, renderer, U, setLook, terrain, setTide: v => { tide = v; U.uLevel.value = v } }; frame(0, 0); el('cover').remove(); document.body.dataset.ready = 1; return }
  await warm()
  loader.progress(1); await new Promise(go => { const t0 = performance.now(), look = () => loader.shown || performance.now() - t0 > 2200 ? go() : setTimeout(look, 60); look() })
  // The first frames are drawn while the loading screen still covers them.
  const paint = () => new Promise(go => { const id = setTimeout(go, 400); requestAnimationFrame(() => { clearTimeout(id); go() }) })
  meet(); walk.pause(true); for (let i = 0; i < 3; i++) { last = performance.now() - 16; frame(performance.now()); await paint() }
  setTimeout(() => journals.finish(), params.has('test') ? 0 : 2500)
  last = performance.now(); renderer.setAnimationLoop(frame); el('cover').classList.add('gone'); setTimeout(() => { loader.stop(); el('cover').remove() }, 1300)
  if (params.has('dev')) openPanel()
  if (params.has('tune')) import('./tune.js').then(t => t.createTuning({ U, LOOKS, setLook, names, look: () => names[look], film, walk, camera, renderer, setTide: v => { tide = v } }))
}

start().then(() => { try { sessionStorage.removeItem('shoreline-again') } catch {} }).catch(e => {
  console.error(e); loader.stop(); el('cover').classList.add('failed'); el('bar').remove()
  el('status').textContent = 'The 3D environment could not start on this device. '
  el('skip').remove(); const a = lead(Object.assign(document.createElement('a'), { textContent: 'To Web Portfolio' })); el('status').append(a)
  // The work stays reachable without the 3D scene.
  try { const d = createDevice({ root: el('reader'), onOpen() {}, onClose() {}, onResize() {} }); el('archive').onclick = () => d.open() } catch {}
})
