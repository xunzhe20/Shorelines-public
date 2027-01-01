import * as THREE from 'three'
import { patch, dull } from './shared.js'
import { SCREEN } from './screen.js'

// Five field journals, one at every place. They are about the shore itself, not the portfolio.
// Words between underscores are underlined in red pencil: each points to something a visitor can go and find.
// `art` names a sketch in public/journal. They were drawn from the models in the game (tools/sketch.py).
export const NOTES = {
  xuno: { place: 'The Hut', title: 'Printing in the Rain', entries: [
    { h: 'Rain since noon', art: ['printer', 'Bowl no. 14. Clay and shell filament.'], t: [
      'Rain since noon, so I stayed in and printed. The machine is old and I have rebuilt most of it by now. On slow days it makes bowls and lamps for the house. On other days it makes parts for the ruins: shims, clips, a mould for the corner block that keeps coming loose.',
      'It still surprises me that the same machine can do a fruit bowl in the morning and a repair for a drowned wall after lunch.'] },
    { h: 'New tools', t: [
      'I am learning as I go. A scanner that fits in one hand. Software that grows a shape instead of drawing it. A filament I mix from shell and clay. Half of it was new to me this year, and a good part of what I try fails. I keep the failures on the shelf. They are more useful than the good ones.',
      '_Press the button on the printer_ if you want to see it lay down a ring at a time.'] },
    { h: 'The roof, and who uses it', art: ['cat', 'Still here. Getting wider.'], t: [
      'I put the roof up to keep the rain off the machines. It turned into the place where I wait the rain out myself.',
      'I am not the only one. A stray tabby walked in one wet night and never really left. It does not like to be reached for. _Fill the blue bowl on the porch_ and it will hear that from anywhere on the beach, then hold a hand out and wait.',
      'It was thin when it came. It is quite large now. I may be feeding it too much.'] },
    { h: 'The radio', t: [
      'The radio on the porch gets three stations. One plays an old tune. One reads out the tide. On the third somebody is talking, too faint to follow.',
      'I took it for a fishing boat. But it talks at the same hour every day, and a fishing boat would have stopped for lunch by now. _Turn the dial_ when you come back from a long walk. Some days it is clearer.'] }
  ] },
  photography: { place: 'Field Survey', title: 'Same Spot, Same Height', entries: [
    { h: 'Every few weeks', art: ['coast', 'From the tripod, out past the first wall.'], t: [
      'Same spot, same height, same lens. I walk down every few weeks and take the picture again. One picture says very little. Forty of them pinned next to each other start to talk.',
      'The mangroves have moved seaward. The lintel on the far arch has dropped by about a hand. A whole flight of steps I photographed in the first month is under sand now.'] },
    { h: 'What stays up', t: [
      'I do not keep every print. The ones that stay on the boards are the ones that show a change, or the ones I cannot explain yet. The rest go in the box under the bench.',
      'The light is best just before dark. _Change the time of day_ and the same wall turns into another place.'] },
    { h: 'The kingfisher', art: ['kingfisher', 'Its better side. It knows.'], t: [
      'There is a collared kingfisher that uses _the broken stone past the tripod_ as its perch. The first week it left whenever I lifted the camera.',
      'Now it lands, turns side on and waits. I think it likes the camera quite a lot. _Look through the tripod and stay on it_ for a while. It comes back to the same stone, and if you are patient it dives.'] },
    { h: 'The one before', t: [
      'There was a robot dog here before mine. Older, same maker, going by the prints. It went _into the mangroves_ behind the boards and I never found it.',
      'Somebody tied strips of red cloth out there, a long time ago. To mark where the good crabs are, I suppose.'] }
  ] },
  architecture: { place: 'The Ruins', title: 'What Was Left Here', entries: [
    { h: 'Nobody knows', art: ['ruin', 'North side at low water.'], t: [
      'I have asked around. Nobody can tell me who built this, or why it was left. It has been here a long time. It is on none of the old charts.',
      'The stone goes on in layers, like something printed. The stair keeps going down below the tide line. Whoever made it did not think of the water as an edge.'] },
    { h: 'Patch, repair, look again', t: [
      'We are not putting it back the way it was. I fix what is about to fall and leave the gaps that something has already moved into. Crabs in the joints, ferns on the shelf, oysters under the tide line.',
      'The newer pieces are the red ones, printed to fit. I count a repair as good if something is living in it by the next season. The town drowned, and it is slowly turning into a reef and a garden. My job is mostly to help with that and stay out of the way.'] },
    { h: 'The robot dog', art: ['robot', 'Lowers its head when it reads a joint.'], t: [
      'I set out a robot dog to walk the repairs. It goes _to the fitted corner, then to the stair_, puts its head down and passes a light over the joint. If a patch has moved by two millimetres it knows before I do.',
      'When it is done it wanders down the beach for no reason I ever gave it, and it only goes in to charge when it has to. _Say hello_ if you meet it. It will offer you a foot.'] },
    { h: 'Under the arch', t: [
      'This corner has become a small hideout. _From the red chair_ you can see more of them further out, standing in the haze. I have not been to any of those yet. I keep wondering what else is out there.',
      'The otters use the fallen wall in front as a road. _Sit down_ before they come. They go off the high end one at a time, and there is always one that needs longer.',
      'Some evenings something large breathes out in the shallows, and is gone before I have turned my head. One night I thought I saw a lamp on the far side. It was probably a star.'] }
  ] },
  artworks: { place: 'Test Station', title: 'Things That Might Survive', entries: [
    { h: 'Sour water', art: ['tanks', 'Three on test. The middle one is winning.'], t: [
      'The sea here is getting more acidic and it eats plain concrete. So the question is which shape, and which mix, can be left out on this coast and still be there in ten years.',
      'I grow the forms in software first. Thick where the waves hit, open where the water should pass through, rough where I want something to hold on.'] },
    { h: 'Failures so far', t: [
      '01. Cracked along the print lines in the first week.',
      '02. Held for a month, then went soft at the base.',
      '03. Too smooth. Nothing would settle on it, so there was no point to it.',
      '04. Too heavy to carry down to the water. My own fault.',
      '05. In the tall tank now. Ribbed, twisted, full of small pockets. It is still holding. _Press the green switch on the tanks_ to run a tide over it.'] },
    { h: 'Scan, make, scan again', art: ['scanner', 'Before and after, laid over each other.'], t: [
      'Everything is scanned before it goes in the water and again when it comes out. I lay the two on top of each other and the difference is the part worth reading. _The switch on the scanner frame_ starts it.',
      'I came here to work on objects and I spend most of my time looking at what the sea does to them.'] },
    { h: 'After dark', t: [
      'No use to the research at all, but _at night small lights come up at the edge of the trees_. I stop working when they start.'] },
    { h: 'Looking for clay', t: [
      'I followed some red cloth _into the trees behind the tanks_ to look for clay. I found a stone basin instead, with small houses in it and a gutter that still runs. Somebody had a patient father, I thought.',
      'Then I counted the floors.'] }
  ] },
  about: { place: 'Campfire', title: 'Nothing to Do Here', entries: [
    { h: 'Sitting down', art: ['camp', 'The chair, the kettle, the view.'], t: [
      'This is the part of the day I look forward to. The fire is going, the kettle is on, and there is nothing here that needs fixing. _Take the chair_ if it is free.',
      'From here you see the whole line of ruins with the sea coming in between them. It is quiet enough to hear the tide turn.'] },
    { h: 'Company', art: ['dog', 'Asleep in five minutes, usually.'], t: [
      'The dog found me in the first week and has kept me company since. It thinks the ball is the reason I came. _Throw it once_ and you will be doing it all evening.',
      'I always cook one fish too many. Nobody here has complained yet. The cat has opinions about how close the dog may lie, and if you _stay by the fire_ you will see how that is settled.',
      'Both of them like a flat stone to sit on. Getting up is no trouble. Then they look at the way down for a while.'] },
    { h: 'The end of the jetty', t: [
      'There is a bell on the last post. I _ring it_ now and then for no reason. The echo comes back late, and a little too low for an echo.',
      'Flat stones lie along the water there. Seven skips is my best. The dog does not count the last two.'] },
    { h: 'The otter', art: ['otter', 'Drying off. Do not disturb.'], t: [
      'If you sit still for long enough, an otter comes out of the water _between the jetty and the ruins_ and rolls in the dry sand to get its coat dry. It looks ridiculous and takes it very seriously. Stay low, and keep some distance.'] },
    { h: 'The heron', art: ['heron', 'Not a statue.'], t: [
      'Some days a white heron stands in the shallows. It looks like it is doing nothing. _Hold still when it is hunting_ and you will see why it was waiting.',
      'I came to the coast to work on it. I did not expect it to be such good company.'] }
  ] }
}
export const JOURNAL_ORDER = ['xuno', 'photography', 'architecture', 'artworks', 'about'] // the order of the spreads on the sheet, as in tools/extras.py
const COLS = 2, ROWS = 3, plain = s => s.replaceAll('_', '')
const picture = src => new Promise(go => { const im = new Image(); im.onload = () => go(im); im.onerror = () => go(null); im.src = src })
export const artOf = name => `journal/${name}.webp`

// The open pages as they lie on the tables, all five on one sheet, and the loose leaf that a hand turns.
export function createJournals(list, { low = false } = {}) {
  const CW = low ? 640 : 1024, CH = Math.round(CW * 2 / 3), sheet = Object.assign(document.createElement('canvas'), { width: CW * COLS, height: CH * ROWS }), g = sheet.getContext('2d'), map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; SCREEN.uJournal.value = map
  const HAND = '"Architects Daughter", "Comic Sans MS", cursive'
  function spread(id, i, art = {}) {
    const n = NOTES[id], k = CW / 1024; g.save(); g.translate(i % COLS * CW, (i / COLS | 0) * CH); g.beginPath(); g.rect(0, 0, CW, CH); g.clip(); g.scale(k, k); const W = 1024, H = CH / k
    if (art.paper) for (const s of [0, 1]) { g.save(); if (s) { g.translate(W, 0); g.scale(-1, 1) } const tall = 512 * art.paper.height / art.paper.width, up = tall * (s ? .12 : .4); for (const y of [-up, tall - up]) g.drawImage(art.paper, 0, y, 512, tall); g.restore() } else { g.fillStyle = '#d9c5a0'; g.fillRect(0, 0, W, H) }
    const wrap = (text, x, y, w, size, lead, most = 99) => { g.font = `400 ${size}px ${HAND}`; let row = ''; for (const word of text.split(' ')) { const next = row ? `${row} ${word}` : word; if (g.measureText(next).width > w && row) { g.fillText(row, x, y); y += lead; row = word; if (--most <= 0) return y } else row = next } g.fillText(row, x, y); return y + lead }
    g.fillStyle = '#2b2622'; g.textBaseline = 'alphabetic'; g.font = `400 38px ${HAND}`; g.fillText(n.place, 48, 74); g.strokeStyle = '#a5432a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(48, 90); g.quadraticCurveTo(140, 84, 60 + g.measureText(n.place).width, 91); g.stroke()
    const pics = n.entries.filter(e => e.art).map(e => [art[e.art[0]], e.art[1]]); g.globalCompositeOperation = 'multiply'
    if (pics[0]?.[0]) { const im = pics[0][0], w = 420, h = w * im.height / im.width; g.drawImage(im, 44, 118, w, h) } if (pics[1]?.[0]) { const im = pics[1][0], h = Math.min(196, 280 * im.height / im.width), w = h * im.width / im.height; g.drawImage(im, W - 48 - w, H - 40 - h, w, h) }
    g.globalCompositeOperation = 'source-over'; let y = 460; y = wrap(plain(pics[0]?.[1] || ''), 52, y, 400, 20, 27); wrap(plain(n.entries[1].t[0]), 52, y + 18, 410, 21, 29, 5)
    y = 74; for (const e of n.entries.slice(0, 1)) { g.font = `400 26px ${HAND}`; g.fillText(e.h, 560, y); y += 38; for (const t of e.t) y = wrap(plain(t), 560, y, 412, 21, 29) + 10 }
    const fold = g.createLinearGradient(W / 2 - 50, 0, W / 2 + 50, 0); fold.addColorStop(0, '#3a241200'); fold.addColorStop(.5, '#3a241290'); fold.addColorStop(1, '#3a241200'); g.fillStyle = fold; g.fillRect(W / 2 - 50, 0, 100, H); g.restore()
  }
  const write = art => { JOURNAL_ORDER.forEach((id, i) => spread(id, i, art)); map.needsUpdate = true }; write()
  const books = list.map(b => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.lean, b.facing, 0, 'YXZ')), p = new THREE.Vector3(b.at[0], b.at[2], -b.at[1])
    return { id: b.record, i: JOURNAL_ORDER.indexOf(b.record), k: b.size, base: p, p: p.clone().addScaledVector(new THREE.Vector3(0, 1, 0), .05), q, x: new THREE.Vector3(1, 0, 0).applyQuaternion(q), up: new THREE.Vector3(0, 1, 0).applyQuaternion(q), z: new THREE.Vector3(0, 0, 1).applyQuaternion(q), side: new THREE.Vector3(Math.sin(b.facing), 0, Math.cos(b.facing)) }
  })
  // The leaf: eight strips that bow while the edge is carried over.
  const N = 9, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx = []; for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  const leaf = new THREE.Mesh(geo, patch(dull({ side: THREE.DoubleSide, roughness: .92 }), { key: 'leafpage', uniforms: { uJournal: SCREEN.uJournal }, vertexHead: 'varying vec2 vJ;', vertex: 'vJ = uv;', head: 'varying vec2 vJ; uniform sampler2D uJournal;', color: 'diffuseColor.rgb = texture2D(uJournal, vJ).rgb;' })); leaf.visible = false; leaf.frustumCulled = false; leaf.layers.set(1); leaf.userData.noShadow = true
  const rise = u => .018 + .020 * Math.sin(Math.min(1, u * 1.25) * Math.PI * .62) - .006 * u, v = new THREE.Vector3()
  function turn(b, angle, out) {
    if (angle === null) { leaf.visible = false; return }
    const k = b.k, w = .235 * k, d = .160 * k, bow = .95 * Math.sin(angle), flat = Math.abs(Math.cos(angle)), c = b.i; leaf.visible = true; leaf.position.copy(b.base); leaf.quaternion.copy(b.q); let x = .004 * k, y = 0
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = angle + bow * (u - .5); if (i) { x += Math.cos(a) * w / N; y += Math.sin(a) * w / N } const h = y + rise(u) * k * flat + .020 * k * (1 - flat) + .003
      pos.set([x, h, -d, x, h, d], i * 6); if (leaf.userData.c !== c) uv.set([(c % 2) / 2 + (.5 + .499 * u) / 2, ((c / 2 | 0) + .004) / 3, (c % 2) / 2 + (.5 + .499 * u) / 2, ((c / 2 | 0) + .996) / 3], i * 4)
      if (i === N && out) out.set(x, h, d * .45).applyQuaternion(b.q).add(b.base)
    }
    if (leaf.userData.c !== c) { leaf.userData.c = c; geo.attributes.uv.needsUpdate = true } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); return out
  }
  return { books, leaf, turn,
    // The sketches and the handwriting come after the world is up, so they never hold it back.
    async finish() {
      const names = [...new Set(Object.values(NOTES).flatMap(n => n.entries.filter(e => e.art).map(e => e.art[0])))], art = {}; await Promise.all([document.fonts?.load(`20px "Architects Daughter"`).catch(() => {}), picture(artOf('paper')).then(im => { art.paper = im }), ...names.map(n => picture(artOf(n)).then(im => { art[n] = im }))]); write(art)
    } }
}

// The same pages in the panel, to be read.
export function journalPage(id) {
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n }, n = NOTES[id], page = el('article', 'leafs'), head = el('header')
  const words = (tag, cls, s) => { const p = el(tag, cls); s.split('_').forEach((part, i) => { if (part) p.append(i % 2 ? el('u', '', part) : part) }); return p }
  head.append(el('p', 'where', `Field Journal, ${n.place}`), el('h2', '', n.title)); page.append(head)
  n.entries.forEach((e, i) => {
    const s = el('section'); s.append(el('h3', '', e.h))
    if (e.art) { const f = el('figure', i % 2 ? 'left' : 'right'), im = el('img'); im.src = artOf(e.art[0]); im.alt = `Pencil sketch. ${e.art[1]}`; im.decoding = 'async'; f.append(im, el('figcaption', '', e.art[1])); s.append(f) }
    e.t.forEach(t => s.append(words('p', '', t))); page.append(s)
  })
  return page
}
