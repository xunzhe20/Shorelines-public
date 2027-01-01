import * as THREE from 'three'
import { patch, U, dull } from './shared.js'
import { unpack } from './plants.js'
import { SCREEN, LED, startScreens } from './screen.js'
import { NET, NETLIGHT } from './units.js'

// Warmth from the lamps is baked into vertex alpha, so it costs no extra lights.
const HEAD = 'varying vec4 vC; varying vec2 vS; float lit(vec3 w){ float h = mix(uHut, 1., smoothstep(uHutAt.w-1., uHutAt.w, distance(w, uHutAt.xyz))); float f = .86+.20*sin(uTime*11.3)*sin(uTime*7.1+1.3)+.10*sin(uTime*23.); f *= .5+.5*uBlaze; return h*mix(f, 1., smoothstep(uFireAt.w-1., uFireAt.w, distance(w, uFireAt.xyz))); }'
const DULL = new Set(['wood', 'rust', 'cloth', 'fabric', 'leaf', 'bone', 'photo', 'journal', 'screen', 'led', 'page', 'emit'])
const base = (key, color, rough, extra = {}, params = {}) => {
  const m = patch(DULL.has(key) ? dull(params) : new THREE.MeshStandardMaterial(params), {
    key: 'st_' + key, lamps: 'baked', vertexHead: 'attribute vec4 color; varying vec4 vC; varying vec2 vS;', vertex: 'vC = color; vS = uv;',
    head: HEAD, color, rough, light: 'reflectedLight.indirectDiffuse += diffuseColor.rgb*vec3(1., .51, .21)*vC.a*vC.a*uLamp*26.*lit(vW);', ...extra
  })
  m.defines = { ...m.defines, USE_UV: '' }
  return m
}
export function createStations(gltf, tex, movers = []) {
  const D = THREE.DoubleSide
  const grain = 'vec3 n_ = texture2D(uNoise, vS*vec2(.10, 1.3)).rgb; float f_ = texture2D(uNoise, vS*vec2(.45, 5.)).b;'
  const wear = 'vec3 n_ = texture2D(uNoise, vS*.9 + vW.xz*.13).rgb; float f_ = texture2D(uNoise, vS*3.1).b;'
  startScreens()
  // Rock and dressed stone of the ruin. The sea has marked both: slime at the waterline, barnacles above it, streaks where rain runs.
  const world = { uniforms: { uRockN: { value: tex.rock } }, vertexHead: 'attribute vec4 color; varying vec4 vC; varying vec2 vS; varying vec3 vNw, vLo; uniform sampler2D uNoise;',
    // The broad stains are worked out per corner of the mesh, not per pixel.
    vertex: 'vC = color; vS = uv; vNw = normalize(mat3(modelMatrix)*objectNormal); { vec3 p_ = (modelMatrix*vec4(position, 1.)).xyz*.27, b_ = pow(abs(vNw), vec3(4.)); b_ /= b_.x+b_.y+b_.z; vLo = textureLod(uNoise, p_.zy, 1.).rgb*b_.x + textureLod(uNoise, p_.xz, 1.).rgb*b_.y + textureLod(uNoise, p_.xy, 1.).rgb*b_.z; }',
    head: HEAD + `varying vec3 vNw, vLo; uniform sampler2D uRockN; float gAl, gGap;
      vec4 tri(sampler2D t, float k){ vec3 b = pow(abs(vNw), vec3(4.)); b /= b.x+b.y+b.z; return texture2D(t, vW.zy*k)*b.x + texture2D(t, vW.xz*k)*b.y + texture2D(t, vW.xy*k)*b.z; }
      vec3 marine(vec3 c, vec3 b){
        vec3 a = vLo; float edge = (a.g-.5)*.42, s = vW.y-.30+edge;
        float run = texture2D(uNoise, vec2((vW.x+vW.z)*.21+a.r*.06, vW.y*.030)).g; c *= mix(1., .58, smoothstep(.50, .74, run)*smoothstep(.9, .2, vNw.y)*smoothstep(-.7, -.1, vNw.y));
        c = mix(c, c*vec3(.72, .70, .50), smoothstep(1.7, .3, s)*.8);
        gAl = smoothstep(.22, -.06, s); c = mix(c, mix(vec3(.016, .019, .012), vec3(.058, .068, .024), b.g), gAl*.93);
        c = mix(c, vec3(.40, .385, .34), smoothstep(.565, .66, b.b)*smoothstep(.30, .12, s)*smoothstep(-.32, -.10, s)*.62);
        float damp_ = smoothstep(.16, .02, vW.y-uLevel); gAl = max(gAl, damp_); return c*mix(1., .62, damp_);
      }` }
  const rough = 'mix(.93, .34, gAl)', relief = (a, b) => `{ vec3 nn = normalize(inverseTransformDirection(normal, viewMatrix)); vec3 g = (tri(uRockN, .62).xyz-.5)*${a} + (tri(uRockN, 2.6).xyz-.5)*${b}; normal = normalize((viewMatrix*vec4(normalize(nn + vec3(g.x, g.y*.3, g.y)), 0.)).xyz); }`
  const mats = {
    coral: base('coral', `vec3 k1 = tri(uNoise, 1.4).rgb, k2 = tri(uNoise, 5.2).rgb; vec3 c_ = vC.rgb*mix(.62, 1.34, k1.b*.55+k2.g*.45);
      vec3 k3 = vLo; float layer = texture2D(uNoise, vec2((vW.x-vW.z)*.07+k3.b*.10, vW.y*.62+k1.r*.12+k3.r*.13)).g; c_ *= mix(.80, 1.10, smoothstep(.30, .60, layer));
      float pit = smoothstep(.52, .68, k1.r*.55 + k2.b*.45)*smoothstep(.38, .62, k3.g); c_ *= mix(1., .42, pit*smoothstep(1., .3, abs(vNw.y)));
      c_ = mix(c_, c_*vec3(1.16, 1.02, .70), smoothstep(.52, .70, k3.b)*.6); c_ = mix(c_, vec3(.105, .115, .040)*(.6+k2.g), smoothstep(.55, .68, k1.g*.6+k2.r*.4)*smoothstep(-.1, .6, vNw.y)*.62);
      diffuseColor.rgb = marine(c_, k2);`, rough, { ...world, normal: relief('1.15', '.80') }),
    // Printed replacements: fired clay laid down in fine courses.
    ...Object.fromEntries(['clay', 'print'].map(k => [k, base(k, `vec3 k1 = tri(uNoise, 1.7).rgb, k2 = tri(uNoise, 6.).rgb; float c0 = vW.y*82. + (k1.r-.5)*.8, w0 = fwidth(c0), l0 = abs(fract(c0)-.5)*2.; float fine_ = 1.-smoothstep(.35, 1.1, w0); gGap = smoothstep(.72-w0, .98, l0)*fine_*step(abs(vNw.y), .8);
      vec3 c_ = vC.rgb*mix(.78, 1.20, k1.b*.6+k2.g*.4)*mix(1., .55, gGap); vec3 m_ = marine(c_, k2); diffuseColor.rgb = mix(c_, m_, .62);`, 'mix(.86, .42, gAl)', { ...world, normal: relief('.16', '.22') })])),
    journal: base('journal', 'diffuseColor.rgb = texture2D(uJournal, vS).rgb*mix(.86, 1.05, texture2D(uNoise, vS*.8).g);', '.92', { uniforms: { ...SCREEN }, head: HEAD + 'uniform sampler2D uJournal;' }),
    pave: base('pave', `vec2 cell = abs(vNw.y) > .6 ? vec2(.62, .31) : vec2(.40, .20); float row = floor(vS.y/cell.y); vec2 p_ = vec2(vS.x/cell.x+row*.5+fract(sin(row*17.3)*7.)*.18, vS.y/cell.y), f_ = abs(fract(p_)-.5), w_ = fwidth(p_), id = floor(p_);
      vec3 k1 = tri(uNoise, 1.1).rgb, k2 = tri(uNoise, 4.4).rgb; float j_ = .030*(.5+k1.g*1.3); vec2 e_ = smoothstep(.5-vec2(j_*.5, j_)-w_, .5-vec2(j_*.5, j_)+w_*.4, f_); gGap = max(e_.x, e_.y)*(1.-smoothstep(.12, .45, max(w_.x, w_.y)));
      vec3 c_ = vC.rgb*mix(.70, 1.22, fract(sin(dot(id, vec2(12.9, 78.2)))*43758.5))*mix(.58, 1.30, k1.b*.5+k2.b*.5); c_ = mix(c_, mix(vec3(.045, .038, .026), vec3(.085, .095, .032), k1.r)*clamp(length(vC.rgb)*2.2, .2, 1.), gGap*.80); diffuseColor.rgb = marine(c_, k2);`, rough, { ...world, normal: relief('.42', '.55') }),
    wood: base('wood', `${grain} diffuseColor.rgb = vC.rgb*mix(.55, 1.45, n_.g)*mix(.72, 1.2, f_);`, '.88', {}, { side: D }),
    metal: base('metal', `${wear} diffuseColor.rgb = mix(vC.rgb*mix(.8, 1.2, f_), vec3(.17,.075,.035), smoothstep(.60, .74, n_.g)*.55);`, 'mix(.42, .75, smoothstep(.55, .7, n_.g))', {}, { metalness: .35, side: D }),
    sheet: base('sheet', `${wear} float run = texture2D(uNoise, vec2(vS.x*.12, vS.y*1.7)).g; diffuseColor.rgb = mix(vC.rgb*mix(.75, 1.2, f_), vec3(.20,.085,.04), smoothstep(.54, .72, run*.6+n_.r*.4)*.75);`, '.55', {}, { metalness: .3, side: D }),
    paint: base('paint', `${wear} diffuseColor.rgb = mix(vC.rgb*mix(.82, 1.15, f_), vC.rgb*.35+vec3(.05,.03,.02), smoothstep(.62, .74, n_.g)*.6);`, '.5', {}, { side: D }),
    rust: base('rust', `${wear} diffuseColor.rgb = mix(vec3(.16,.19,.13), vec3(.27,.10,.04), smoothstep(.42, .58, n_.g))*mix(.6, 1.25, f_)*clamp(length(vC.rgb)*3.4, .2, 1.);`, '.8', {}, { side: D }),
    // Cloth that hangs free: the flag and the washing. The second texture number says how loosely a point hangs, the first how far along it is.
    fabric: base('fabric', 'vec3 n_ = texture2D(uNoise, vS*vec2(1.3, .8)).rgb; diffuseColor.rgb = vC.rgb*mix(.72, 1.18, n_.r)*(1.+.10*sin(vS.x*260.)*sin(vS.y*300.));', '.95', { vertex: `vC = color; vS = uv; { vec3 o_ = (modelMatrix*vec4(position, 1.)).xyz; float g_ = clamp(gust(o_.xz)*1.5, .10, 1.6), l_ = uv.y, t_ = uTime*4.8;
      float w_ = sin(t_ - uv.x*4.6 - position.y*1.4)*.60 + sin(t_*1.63 - uv.x*7.7 + 1.3)*.26 + sin(t_*.23 + o_.x)*.22; if (uv.x < 8.) {
      // Washing: it hangs from the line, leans a little with the wind and swings slowly. The whole sheet moves one way, so nothing folds through itself.
      float h_ = l_*l_*(3. - l_*2.6)*2.1, a_ = g_*(.075 + .060*sin(uTime*1.25 + uv.x*1.1) + .022*sin(uTime*2.3 - uv.x*3.2 - l_*7.)); transformed += vec3(-.133, 0., -.991)*a_*h_; transformed.y += a_*a_*h_*.9;
      } else { transformed += objectNormal*w_*l_*(.10+.13*g_)*mix(1.2, .9, l_); transformed.y += (cos(t_*.93 - uv.x*3.9)*.040*g_ - (1.6-g_)*.17*l_)*l_; } }`,
      normal: 'normal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); normal *= sign(dot(normal, normalize(vViewPosition)));' }, { side: D }),
    cloth: base('cloth', `${wear} diffuseColor.rgb = vC.rgb*mix(.70, 1.18, n_.r)*mix(.88, 1.08, f_);`, '.95', {}, { side: D }),
    leaf: base('leaf', 'diffuseColor.rgb = vC.rgb;', '.6', {}, { side: D }),
    bone: base('bone', 'diffuseColor.rgb = vC.rgb*mix(.85, 1.1, texture2D(uNoise, vW.xy*1.4).g);', '.62'),
    panel: base('panel', 'vec2 g_ = abs(fract(vS*vec2(8.3, 8.3))-.5); diffuseColor.rgb = mix(vC.rgb, vec3(.20,.22,.25), step(.465, max(g_.x, g_.y)));', '.18'),
    water: base('water', 'diffuseColor.rgb = vC.rgb;', '.12'),
    photo: base('photo', 'diffuseColor.rgb = texture2D(uPrints, vS).rgb;', '.7', { uniforms: { uPrints: { value: tex.prints } }, head: HEAD + 'uniform sampler2D uPrints;' }),
    // The bench monitor. After each round of the survey robot a fresh line of readings runs across it and the seam is drawn in.
    screen: base('screen', 'diffuseColor.rgb = vec3(.01);', '.3', { uniforms: { uPrints: { value: tex.prints }, ...SCREEN }, head: HEAD + 'uniform sampler2D uPrints; uniform float uSeen, uRounds;', light: `vec2 q_ = (vS*1024.-vec2(628., 810.))/vec2(300., 190.); vec3 s_ = texture2D(uPrints, vS).rgb; float in_ = step(0., q_.x)*step(q_.x, 1.)*step(0., q_.y)*step(q_.y, 1.);
      float sweep = exp(-pow((q_.x-.52-uSeen*.48)*26., 2.))*step(uSeen, .999)*step(.001, uSeen); float mark = step(.90, q_.y)*step(q_.y, .94)*step(.54, q_.x)*step(q_.x, .54+.07*uRounds)*step(.25, fract(q_.x*28.)); float ring = smoothstep(.012, .004, abs(length((q_-vec2(.80, .47))*vec2(1.58, 1.))-.16))*uSeen;
      reflectedLight.indirectDiffuse += (s_ + in_*vec3(1., .42, .16)*(sweep*.5 + mark*.9 + ring*.8))*(.25+uLamp*.9);` }),
    led: base('led', 'diffuseColor.rgb = vec3(.008);', '.35', { uniforms: { uPrints: { value: tex.prints }, ...SCREEN }, head: HEAD + 'uniform sampler2D uPrints;' + LED, light: 'reflectedLight.indirectDiffuse += led(vS, 1.)*(.36+uLamp*.38);' }),
    // The survey tablets. One material for the whole thing: the first texture number says what a corner is made of (0 to 1 the picture, 14 lights, 15 algae in water).
    tab: base('tab', 'float k_ = floor(vS.x); diffuseColor.rgb = k_ < 2. ? vec3(.006, .009, .009) : k_ == 15. ? vC.rgb*.15 : k_ == 14. ? vec3(.05) : vC.rgb*mix(.90, 1.06, texture2D(uNoise, vW.xy*1.4).g)*(k_ == 11. ? .86+.20*step(.4, fract(vW.y*120.)) : 1.);', 'vS.x < 2. ? .22 : vS.x < 13. && vS.x >= 12. ? .38 : .62', { uniforms: { ...NET }, head: HEAD + NETLIGHT, light: `if (vS.x < 2.) reflectedLight.indirectDiffuse += net(vS)*(.62+uLamp*.42); else if (vS.x >= 14. && vS.x < 15.) reflectedLight.indirectDiffuse += vC.rgb*(.5+uLamp*2.2); else if (vS.x >= 15.) {
      float y_ = vS.y*46., a_ = vS.x*7.; vec2 q_ = vec2(a_, y_-uTime*1.5), c_ = floor(q_); float r_ = fract(sin(dot(c_, vec2(12.9, 78.2)))*43758.5), b_ = smoothstep(.30, .16, length((fract(q_)-.5)*vec2(1., 1.1)+vec2(sin(uTime*2.+r_*9.)*.12, 0.)))*step(.72, r_), s_ = .55+.45*texture2D(uNoise, vec2(a_*.12+uTime*.013, vS.y*1.7-uTime*.02)).g;
      reflectedLight.indirectDiffuse += vec3(.052, .118, .050)*(s_*s_*(.34+uLamp*.36) + b_*(.30+uLamp*.40)); }` }, { side: D }),
    emit: base('emit', '// A lamp shade that is switched off is pale and plain, and its openings stay dark.\n diffuseColor.rgb = vec3(.56, .53, .47)*smoothstep(.55, .40, vC.r)*(1.-clamp(lit(vW), 0., 1.));', '1.', { light: 'reflectedLight.indirectDiffuse += vC.rgb*(.5+uLamp*3.2)*lit(vW);' }),
    glass: patch(new THREE.MeshStandardMaterial({ color: 0xbfd0cd, roughness: .06, metalness: 0, transparent: true, opacity: .14, depthWrite: false, side: D }), { key: 'st_glass' })
  }
  const group = new THREE.Group(), byKind = new Map()
  // Parts that move on their own, such as the balloon, keep their own pivot.
  const parts = movers.map(o => { const g = new THREE.Group(); g.position.set(o.at[0], o.at[2], -o.at[1]); group.add(g); return { ...o, group: g, base: g.position.clone(), byKind: new Map(), a: 0, b: 0 } })
  gltf.updateWorldMatrix(true, true)
  gltf.traverse(o => {
    if (!o.isMesh) return
    const kind = o.material.name.startsWith('st_') ? o.material.name.slice(3).split('.')[0] : null
    const own = parts.find(p => o.name.startsWith(p.part) || o.parent?.name.startsWith(p.part)), pile = own ? own.byKind : byKind
    if (kind && mats[kind]) { pile.has(kind) || pile.set(kind, []); pile.get(kind).push(unpack(o)) } else {
      // Anything Glen adds with its own materials and textures is used as it is.
      const mesh = new THREE.Mesh(o.geometry, patch(o.material, { key: 'own_' + o.material.uuid })); mesh.applyMatrix4(o.matrixWorld)
      mesh.castShadow = mesh.receiveShadow = true; group.add(mesh)
    }
  })
  // One mesh per material across all stations keeps the draw count low.
  for (const [pile, home] of [[byKind, group], ...parts.map(p => [p.byKind, p.group])]) for (const [kind, list] of pile) for (const g of home === group && SPREAD.has(kind) ? tiles(merge(list), kind === 'coral' ? 10 : 16) : [merge(list)]) {
if (kind === 'tab') { const q = g.getAttribute('uv'); for (let i = 0; i < q.count; i++) if (q.getX(i) < 2) q.setXY(i, Math.round(q.getX(i) * 2) / 2, Math.round(q.getY(i) * 3) / 3) } // the packed file rounds these off
    const mesh = new THREE.Mesh(g, mats[kind]); if (home !== group) g.translate(-home.position.x, -home.position.y, -home.position.z)
    mesh.castShadow = kind !== 'glass' && kind !== 'fabric'; mesh.receiveShadow = kind !== 'glass' && kind !== 'emit'
    if (kind === 'glass') mesh.renderOrder = 6
    // The sun's shadow map is drawn once, so anything that moves does not cast into it.
    if (home !== group) mesh.castShadow = false
    // Only what stands in or beside the water is drawn a second time for its reflection.
    if (SPREAD.has(kind)) { g.computeBoundingBox(); if (kind === 'leaf' || kind === 'print' || g.boundingBox.min.y > .25) mesh.layers.set(1) } else if (/^(cloth|fabric|metal|rust|paint|bone|emit|panel|water|photo|journal|page|screen|glass)$/.test(kind) && home === group || kind === 'tab') mesh.layers.set(1)
    home.add(mesh)
  }
  // The balloon leans with each gust and lags behind it. The kayak rises with the tide and rocks a little.
  const update = (dt, gust, level, bump, from) => {
    const t = U.uTime.value
    for (const p of parts) {
      if (p.kind === 'tablet') continue // moved by hand, see units.js
      if (p.kind === 'sway') {
        p.a = THREE.MathUtils.damp(p.a, -(gust - .42) * .085 + Math.sin(t * .47) * .012, .7, dt); p.b = THREE.MathUtils.damp(p.b, Math.sin(t * .31) * .022 + Math.sin(t * .83 + 1) * .008, 1.2, dt)
        p.group.rotation.set(p.b, Math.sin(t * .13) * .06, p.a); p.group.position.y = p.base.y + Math.sin(t * .62) * .045 + Math.sin(t * 1.13) * .015
      } else if (p.kind === 'spin') { p.a = THREE.MathUtils.damp(p.a, .5 + Math.max(0, gust) * 4.2, .5, dt); p.group.rotation.y -= p.a * dt } else { const o = p.base.x * 1.7; if (p.part !== 'kayak') { p.group.position.y = p.base.y + level + Math.sin(t * 1.1 + o) * .035; p.group.rotation.set(Math.sin(t * .83 + o) * .09, 0, Math.sin(t * 1.07 + o * 2) * .10); continue }
        p.group.position.y = p.base.y + level + Math.sin(t * .9) * .014; p.group.rotation.set(Math.sin(t * .71) * .022 + bump * .05, Math.sin(t * .22) * .05, Math.sin(t * .93 + 1) * .035 + bump * .06) }
    }
  }
  return { group, update, parts }
}

// Stone is spread all over the site, so it is cut into squares and only those in view are drawn.
const SPREAD = new Set(['coral', 'clay', 'pave', 'print', 'leaf'])
function tiles(g, size) {
  const p = g.getAttribute('position'), idx = g.index.array, cells = new Map()
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i], k = `${Math.floor(p.getX(a) / size)},${Math.floor(p.getZ(a) / size)}`; let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(idx[i], idx[i + 1], idx[i + 2]) }
  return [...cells.values()].map(list => {
    const seen = new Map(), out = new THREE.BufferGeometry(), ix = new Uint32Array(list.length); list.forEach((v, i) => { let n = seen.get(v); if (n === undefined) seen.set(v, n = seen.size); ix[i] = n })
    for (const name of ['position', 'normal', 'uv', 'color']) { const s = g.getAttribute(name), a = new Float32Array(seen.size * s.itemSize); for (const [v, n] of seen) for (let c = 0; c < s.itemSize; c++) a[n * s.itemSize + c] = s.array[v * s.itemSize + c]; out.setAttribute(name, new THREE.BufferAttribute(a, s.itemSize)) }
    out.setIndex(new THREE.BufferAttribute(ix, 1)); return out
  })
}

function merge(list) {
  const out = new THREE.BufferGeometry(), count = list.reduce((a, g) => a + g.getAttribute('position').count, 0)
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 4]]) {
    const a = new Float32Array(count * size); let o = 0
    for (const g of list) { const s = g.getAttribute(name); s && a.set(s.array, o); o += g.getAttribute('position').count * size }
    out.setAttribute(name, new THREE.BufferAttribute(a, size))
  }
  const idx = []; let base = 0
  for (const g of list) { const n = g.getAttribute('position').count; if (g.index) for (const i of g.index.array) idx.push(i + base); else for (let i = 0; i < n; i++) idx.push(i + base); base += n }
  out.setIndex(idx)
  return out
}

// Labels on glass that appear above a station when someone is close by, or all together during a survey.
export function createTags(places, parent) {
  const make = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; if (text) n.textContent = text; return n }
  const tags = places.map(p => {
    const el = make('div', 'tag'), card = make('div', 'card'), far = make('em', 'far'); card.append(make('strong', '', p.place), make('span', '', p.title), far); el.append(card, make('i', 'stem')); parent.append(el)
    return { el, far, at: new THREE.Vector3(p.at[0], p.at[2], -p.at[1]), reach: p.reach, on: false, w: 0, shown: '' }
  })
  const v = new THREE.Vector3()
  // With the map up every place is named for as long as the map stays: over the place itself when it is in view, otherwise at the edge on its side.
  // `lean`, on a phone: only what is in view, as one small line. The map has all the names.
  return (pos, camera, w, h, survey, map, lean) => {
    const stack = [0, 0], put = survey && map?.offsetWidth ? [[map.offsetLeft, map.offsetTop, map.offsetLeft + map.offsetWidth, map.offsetTop + map.offsetHeight]] : []
    for (const t of tags) {
      const d = Math.hypot(pos.x - t.at.x, pos.z - t.at.z), local = v.copy(t.at).applyMatrix4(camera.matrixWorldInverse).x
      v.copy(t.at).project(camera)
      const seen = v.z < 1 && Math.abs(v.x) < (survey ? .94 : 1.02), show = seen && (d < t.reach || survey) || survey && !lean, side = show && !seen ? local < 0 ? 1 : 2 : 0
      if (show && side !== t.side) { t.side = side; t.el.classList.toggle('aside', side > 0); t.el.classList.toggle('r', side === 2); t.w = t.el.offsetWidth }
      if (show !== t.on) { t.on = show; t.el.classList.toggle('on', show); if (show) t.w = t.el.offsetWidth }
      const text = survey ? `${Math.round(d)} m` : ''; if (text !== t.shown && (survey || !show)) { t.shown = text; t.far.textContent = text; if (show) t.w = t.el.offsetWidth }
      if (!show) continue
      const half = t.w / 2 + 12, x = Math.min(w - half, Math.max(half, side ? side === 1 ? 0 : w : (v.x + 1) / 2 * w)); let y = side ? h * .50 + stack[side - 1]++ * 36 : Math.max(150, Math.min(h * .72, (1 - v.y) / 2 * h))
      // Names never lie under the map or on top of each other: whichever comes later moves down.
      if (survey) { const tall = side ? 32 : 84; for (let n = 0; n < 8; n++) { const b = put.find(q => x - half + 8 < q[2] && x + half - 8 > q[0] && y - tall < q[3] && y > q[1]); if (!b) break; y = b[3] + tall + 6 } put.push([x - half + 8, y - tall, x + half - 8, y]) }
      t.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`
    }
  }
}
