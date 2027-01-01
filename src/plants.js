import * as THREE from 'three'
import { patch, dull } from './shared.js'

const v3 = a => `vec3(${a.map(x => x.toFixed(3)).join(',')})`
// Leaf-like colours chosen per leaf from the random value stored in the vertex colour.
const ramp = (a, b, old) => `float r_ = vR; diffuseColor.rgb *= mix(mix(${v3(a)}, ${v3(b)}, smoothstep(0., .8, r_)), ${v3(old)}, smoothstep(.86, .93, r_));`
const RAND = { vertexHead: 'attribute vec4 color; varying float vR;', vertex: 'vR = color.r;', head: 'varying float vR;' }
const TRANSLUCENT = `{ float back = pow(clamp(dot(normalize(vW-cameraPosition), uSun), 0., 1.), 3.); reflectedLight.directDiffuse += diffuseColor.rgb*vec3(1.3, 1.2, .45)*back*uCore*.8; }`

// Plants dissolve when the camera pushes into them.
const FADE = 'if (length(vW-cameraPosition) < .7 + 1.5*vR) discard;\n'

function flat(key, color, rough = .8, extra = {}) {
  return patch(dull({ side: THREE.DoubleSide }), { key, ...RAND, color: FADE + color, rough: rough.toFixed(2), ...extra })
}

export function createMaterials(tex) {
  const card = (key, map) => patch(dull({ map, alphaTest: .42, side: THREE.DoubleSide }), {
    key, far: true, vertexHead: 'attribute vec4 color; attribute float aIn; varying float vR, vIn;',
    vertex: `vR = color.r; vIn = aIn;

      { vec2 o_ = (modelMatrix*instanceMatrix*vec4(0., 0., 0., 1.)).xz; float g_ = gust(o_), s_ = uTime*1.15 + position.x*.7 + position.z*.5 + o_.x;
        transformed += (vec3(sin(s_), .35*sin(s_*1.7), cos(s_*.8))*.030 + vec3(.05, 0., .02))*(.35 + 1.5*g_)*smoothstep(1., 4., position.y); }`,
    head: 'varying float vR, vIn;',
    color: `if (length(vW-cameraPosition) < .6 + 2.2*vR) discard;
      diffuseColor.rgb *= vec3(.92, 1.08, .72)*mix(.70, 1.15, vR)*mix(.16, .92, vIn*vIn);`,
    // Leaves in shade do not mirror the bright sky.
    rough: '.62', light: TRANSLUCENT + 'reflectedLight.indirectSpecular *= .15; reflectedLight.directSpecular *= .15; reflectedLight.indirectDiffuse *= mix(.80, 1.15, vIn);'
  })
  const SWAY = `vR = color.r; { vec2 o_ = (modelMatrix*instanceMatrix*vec4(0., 0., 0., 1.)).xz; float g_ = gust(o_); transformed.xz += vec2(sin(uTime*1.9 + o_.x*2. + position.x*2.), cos(uTime*1.5 + o_.y*2.))*.055*(.2 + 1.4*g_)*max(position.y, 0.); }`
  const bandAlgae = `float h_ = vW.y-uLevel + (texture2D(uNoise, vW.xz*.4+vW.y*.2).r-.5)*.35;`
  const m = {
    mangrove_leaf: card('cardM', tex.leafM), forest_leaf_card: card('cardF', tex.leafF),
    forest_leaf: flat('forest', ramp([.020, .048, .012], [.075, .13, .025], [.20, .11, .03]), .5, { light: TRANSLUCENT, vertex: SWAY }),
    creeper: flat('creeper', ramp([.055, .11, .022], [.13, .21, .04], [.28, .24, .05]), .5, { light: TRANSLUCENT, vertex: SWAY }),
    grass: flat('grass', ramp([.08, .105, .024], [.22, .23, .065], [.36, .28, .12]), .6, { light: TRANSLUCENT, vertex: SWAY }),
    dead_leaf: flat('dead', ramp([.075, .04, .016], [.30, .17, .055], [.42, .30, .08]), .7),
    propagule: flat('propagule', ramp([.09, .10, .03], [.16, .16, .05], [.20, .12, .05]), .5),
    shell: flat('shell', ramp([.5, .43, .35], [.78, .71, .62], [.6, .45, .35]), .35),
    driftwood: flat('driftwood', 'diffuseColor.rgb *= vec3(.36,.31,.255)*(.45+1.1*texture2D(uNoise, vec2((vW.x-vW.z)*.22, vW.y*1.6+(vW.x+vW.z)*.9)).g);', .9),
    mud: flat('mud', 'diffuseColor.rgb *= vec3(.13,.095,.062)*(.5+texture2D(uNoise, vW.xz*.9+vW.y).g);', .6),
    bark: flat('bark', 'diffuseColor.rgb *= vec3(.17,.125,.09)*(.35+1.2*texture2D(uNoise, vec2((vW.x+vW.z)*1.3, vW.y*.55)).g*.6 + .4*texture2D(uNoise, vec2((vW.x-vW.z)*2.9, vW.y*1.7)).b);', .95),
    root: flat('root', `${bandAlgae} float n_ = texture2D(uNoise, vec2(vW.x+vW.z, vW.y*.7)*1.1).g;
      vec3 c_ = mix(vec3(.075,.044,.028), vec3(.25,.165,.108), smoothstep(.25, .75, n_));
      c_ = mix(c_, vec3(.50,.46,.38), smoothstep(.56, .66, texture2D(uNoise, vW.xz*3.1+vW.y*2.3).b)*smoothstep(1.05, .75, h_)*.8);
      c_ = mix(c_, vec3(.045,.040,.026), smoothstep(.55, .25, h_)*.75); diffuseColor.rgb *= c_;`, .75),
    granite: patch(new THREE.MeshStandardMaterial(), {
      key: 'granite', uniforms: { uRockN: { value: tex.rock } }, vertexHead: 'varying vec3 vNw;',
      vertex: `{ vec3 q_ = objectNormal;
        #ifdef USE_INSTANCING
          q_ = mat3(instanceMatrix)*q_;
        #endif
        vNw = normalize(mat3(modelMatrix)*q_); }`,
      head: `varying vec3 vNw; uniform sampler2D uRockN; float gAl;
        vec4 tri(sampler2D t, float k){ vec3 b = pow(abs(vNw), vec3(4.)); b /= b.x+b.y+b.z; return texture2D(t, vW.zy*k)*b.x + texture2D(t, vW.xz*k)*b.y + texture2D(t, vW.xy*k)*b.z; }`,
      color: `vec3 k0 = texture2D(uNoise, vW.xz*.16+vW.y*vec2(.11, .13)).rgb, k1 = tri(uNoise, 1.5).rgb;
        vec3 c_ = mix(vec3(.085,.077,.070), vec3(.43,.39,.345), smoothstep(.22, .72, k1.b*.65+k1.g*.35)); c_ *= mix(.62, 1.15, k0.r);
        float streak = texture2D(uNoise, vec2((vW.x+vW.z)*.55, vW.y*.05)).g; c_ *= mix(1., .45, smoothstep(.55, .72, streak)*smoothstep(.95, .4, vNw.y));
        float h_ = vW.y-uLevel + (k0.g-.5)*.7;
        c_ = mix(c_, vec3(.40,.20,.075), smoothstep(.66, .76, texture2D(uNoise, vW.xz*.42+vW.y*vec2(.31, .27)).g)*smoothstep(.5, 1.1, h_)*.7);
        gAl = smoothstep(.62, .28, h_); c_ = mix(c_, mix(vec3(.022,.024,.016), vec3(.065,.072,.028), k1.g), gAl*.9);
        c_ = mix(c_, vec3(.42,.40,.34), smoothstep(.60, .70, k1.b)*smoothstep(.75, .6, h_)*smoothstep(.2, .35, h_)*.5);
        c_ *= mix(.55, 1., smoothstep(-.6, .5, vNw.y)); diffuseColor.rgb = c_;`,
      rough: 'mix(.88, .38, gAl)',
      normal: `{ vec3 nn = normalize(inverseTransformDirection(normal, viewMatrix)); vec3 g = (tri(uRockN, .55).xyz-.5)*.9 + (tri(uRockN, 2.1).xyz-.5)*.5; normal = normalize((viewMatrix*vec4(normalize(nn + vec3(g.x, g.y*.3, g.y)), 0.)).xyz); }`
    })
  }
  return m
}

// Reads a quantised attribute into plain floats and applies the node's transform.
export function unpack(mesh) {
  const src = mesh.geometry, g = new THREE.BufferGeometry()
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 4]]) {
    const a = src.getAttribute(name)
    if (!a) continue
    const out = new Float32Array(a.count * size)
    for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) out[i * size + c] = c < a.itemSize ? a.getComponent(i, c) : 1
    g.setAttribute(name, new THREE.BufferAttribute(out, size))
  }
  if (src.index) g.setIndex(src.index)
  mesh.updateWorldMatrix(true, false)
  return g.applyMatrix4(mesh.matrixWorld)
}

export function createScenery(kit, layout, mats, ground, low) {
  const group = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion()
  const DEBRIS = /^(litter|twigs|propagules|shells|pneumatophores|bankroots|vine|strap|fern|shrub)/
  for (const [name, list] of Object.entries(layout.items)) {
    const node = kit.getObjectByName('kit_' + name)
    if (!node) { console.warn('Missing from kit:', name); continue }
    const parts = []
    node.traverse(o => { if (o.isMesh) parts.push(o) })
    let items = list
    if (low && /^(fern|strap|shrub)/.test(name)) items = list.filter((_, i) => i % 2 === 0)
    if (low && /^rock_00[678]/.test(name)) items = list.filter((_, i) => i % 3)
    for (const part of parts) {
      const geo = unpack(part), tree = /^(rhizophora|forest)/.test(name)
      let key = part.material.name
      if (key === 'ground') continue
      if (tree && key.endsWith('leaf')) {
        // Round, soft shading for a crown made of flat cards.
        const p = geo.getAttribute('position'), n = geo.getAttribute('normal'), inn = new Float32Array(p.count)
        geo.computeBoundingBox()
        const c = geo.boundingBox.getCenter(new THREE.Vector3()), s = geo.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5), d = new THREE.Vector3()
        c.y -= s.y * .25
        for (let i = 0; i < p.count; i++) {
          d.set((p.getX(i) - c.x) / s.x, (p.getY(i) - c.y) / s.y, (p.getZ(i) - c.z) / s.z)
          inn[i] = THREE.MathUtils.clamp(d.length() * .75 + d.y * .35, 0, 1)
          d.y += .35; d.normalize(); n.setXYZ(i, d.x, d.y, d.z)
        }
        geo.setAttribute('aIn', new THREE.BufferAttribute(inn, 1))
        if (key === 'forest_leaf') key = 'forest_leaf_card'
      }
      const mat = mats[key]
      if (!mat) { console.warn('No material for', key); continue }
      // Split long lists by area so off-screen plants are skipped.
      const cells = new Map()
      items.forEach(it => { const k = items.length > 12 ? `${Math.floor(it[0] / 16)},${Math.floor(it[1] / 16)}` : 'all'; cells.has(k) ? cells.get(k).push(it) : cells.set(k, [it]) })
      for (const cell of cells.values()) {
        const mesh = new THREE.InstancedMesh(geo, mat, cell.length)
        cell.forEach((t, i) => mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(t[0], t[2], -t[1]), q.set(t[3], t[5], -t[4], t[6]), new THREE.Vector3(t[7], t[8], t[7]))))
        mesh.computeBoundingSphere()
        const small = DEBRIS.test(name)
        mesh.castShadow = !/^(litter|twigs|propagules|shells|vine)/.test(name)
        mesh.receiveShadow = true
        if (small) { mesh.layers.set(1); mesh.userData.small = true }
        group.add(mesh)
      }
    }
  }
  const far = kit.getObjectByName('kit_farland')
  if (far) {
    const part = far.isMesh ? far : far.children[0], geo = unpack(part), n = geo.getAttribute('position').count, a = new Uint8Array(n * 3)
    for (let i = 0; i < n; i++) a[i * 3 + 1] = 255 * THREE.MathUtils.smoothstep(geo.getAttribute('position').getY(i), .55, 1.05)
    geo.setAttribute('aMask', new THREE.BufferAttribute(a, 3, true))
    group.add(new THREE.Mesh(geo, ground))
  }
  return group
}

// Low hills across the water, only a silhouette in the haze.
export function createHills(treeline) {
  const g = new THREE.Group(), mat = patch(dull({ side: THREE.DoubleSide, color: 0x26331f }))
  for (const [cx, cz, w, h, s] of [[170, -460, 330, 8, 1], [-40, -560, 190, 11, 2], [380, -560, 220, 13, 3]]) {
    const pos = [], idx = []
    for (let i = 0; i < 90; i++) {
      const t = i / 89, y = h * Math.pow(Math.sin(Math.PI * t), .6) * (.62 + .22 * Math.sin(t * 9 + s * 2) + .12 * Math.sin(t * 23 + s) + .05 * Math.sin(t * 170))
      pos.push(cx + (t - .5) * w, -1, cz, cx + (t - .5) * w, Math.max(0, y), cz)
      if (i) idx.push(i * 2 - 2, i * 2, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2 - 1)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals()
    g.add(new THREE.Mesh(geo, mat))
  }
  // Forest continues into the distance as strips of real trees, one behind the other.
  // Each one steps down to nothing where it meets the sea, like a headland. Farther ones overlap behind it.
  const strip = (line, scale, top, shade, slide, taper = 30) => {
    const c = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = 120, pts = c.getSpacedPoints(n), len = c.getLength()
    const pos = [], uv = [], nor = [], thin = [], idx = []
    pts.forEach((p, i) => {
      const run = slide + i / n * len, end = Math.min(i, n - i) / n * len, k = THREE.MathUtils.smoothstep(end, 0, taper), h = top * (.10 + .90 * Math.pow(k, .8)) * (.90 + .10 * Math.sin(run * .13) + .07 * Math.sin(run * .041 + 2))
      pos.push(p.x, -1.0, p.z, p.x, h - 1.0, p.z); uv.push(run / (44 * scale), 0, run / (44 * scale), 1); nor.push(-p.x * .02, .6, -p.z * .02, -p.x * .02, .9, -p.z * .02); thin.push(1 - k, 1 - k)
      if (i) idx.push(i * 2 - 2, i * 2, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2 - 1)
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('aThin', new THREE.Float32BufferAttribute(thin, 1)); geo.setIndex(idx)
    const m = patch(dull({ map: treeline, alphaTest: .35, side: THREE.DoubleSide }), { far: true,
      key: 'strip' + shade, vertexHead: 'attribute float aThin; varying float vThin;', vertex: 'vThin = aThin; transformed.x += gust(position.xz)*.12*uv.y;', head: 'varying float vThin;',
      color: `diffuseColor.a -= vThin*(.25 + .75*texture2D(uNoise, vW.xz*.05 + vW.y*.06).r); diffuseColor.rgb *= vec3(1.25, 1.45, .85)*${shade.toFixed(2)}*mix(.35, 1.1, smoothstep(-1., 7., vW.y));`, light: TRANSLUCENT })
    g.add(new THREE.Mesh(geo, m))
  }
  strip([[17, 58], [8, 50], [-2, 43], [-13, 38], [-26, 31], [-34, 17], [-37, 0], [-37, -18], [-35, -34], [-35, -50], [-46, -76], [-68, -112], [-110, -160], [-170, -215]], .85, 13, 1, 0)
  strip([[19, 84], [8, 74], [-4, 62], [-17, 50], [-32, 38], [-42, 20], [-45, 0], [-45, -22], [-44, -44], [-52, -70], [-72, -104], [-106, -148], [-170, -200]], 1.05, 16.5, .72, 17)
  strip([[21, 132], [6, 124], [-14, 116], [-44, 104], [-80, 84]], 1.1, 15, .8, 31, 44)
  strip([[22, 214], [0, 206], [-34, 192], [-80, 170]], 1.3, 17, .72, 9, 60)
  return g
}

// Thickets that close the view past the survey area, and grass where the sand meets the forest.
export function createUndergrowth(tex, terrain, edge, keep, low) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const quad = (w, h, rows) => {
    const pos = [], uv = [], nor = [], idx = [], side = []
    for (const a of [0, 1.25]) { const s = pos.length / 3, c = Math.cos(a) * w / 2, d = Math.sin(a) * w / 2
      pos.push(-c, 0, -d, c, 0, d, c, h, d, -c, h, -d); uv.push(0, rows[0], rows[2], rows[0], rows[2], rows[1], 0, rows[1]); for (let i = 0; i < 4; i++) nor.push(0, .85, .4); side.push(...(rows[0] > .4 ? [-1, 1, 1, -1] : [0, 0, 0, 0])); idx.push(s, s + 1, s + 2, s, s + 2, s + 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx); return g
  }
  const mat = patch(dull({ map: tex, alphaTest: .4, side: THREE.DoubleSide }), {
    key: 'under', vertexHead: 'attribute vec2 aPick; attribute float aSide; varying float vTop, vTint, vSide;',
    vertex: `vTop = position.y; vSide = aSide; vTint = aPick.y; { vec2 o_ = (modelMatrix*instanceMatrix*vec4(0., 0., 0., 1.)).xz; float g_ = gust(o_); transformed.xz += vec2(sin(uTime*1.7 + o_.x*2.), cos(uTime*1.3 + o_.y*2.))*.05*(.25 + 1.5*g_)*position.y; }`,
    head: 'varying float vTop, vTint, vSide;',
    color: `if (length(vW-cameraPosition) < .8 + 1.2*vTint) discard;
      // Thin out towards the sides so no picture edge shows.
      diffuseColor.a *= smoothstep(1., .66, abs(vSide) + (texture2D(uNoise, vW.xy*.9+vW.z).g-.5)*.5);
      diffuseColor.rgb *= vec3(1.02, 1.08, .80)*mix(.62, 1.12, vTint)*mix(.30, 1.05, smoothstep(0., .75, vTop));`,
    light: TRANSLUCENT + 'reflectedLight.indirectSpecular *= .2;'
  })
  // Each plant shows its own part of the picture.
  const compile = mat.onBeforeCompile
  mat.onBeforeCompile = (s, r) => { compile(s, r); s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x += aPick.x;') }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), group = new THREE.Group()
  const cover = (x, z) => { const k = terrain.maskAt(x, z), h = terrain.heightAt(x, z); return [h, k ? k[1] : h > .9 ? 1 : 0, k ? k[0] : 0] }
  const plant = (list, geo) => {
    const tiles = new Map(); for (const t of list) { const k = `${Math.floor(t[0] / 18)},${Math.floor(t[1] / 18)}`; tiles.has(k) || tiles.set(k, []); tiles.get(k).push(t) }
    for (const tile of tiles.values()) {
      const g = geo.clone(); g.setAttribute('aPick', new THREE.InstancedBufferAttribute(new Float32Array(tile.flatMap(t => [t[4], rnd()])), 2))
      const o = new THREE.InstancedMesh(g, mat, tile.length)
      tile.forEach((t, i) => o.setMatrixAt(i, m.compose(new THREE.Vector3(t[0], t[2] - .05, t[1]), q.setFromAxisAngle(up, rnd() * 6.28), new THREE.Vector3(t[3], t[3] * (.85 + rnd() * .4), t[3]))))
      o.computeBoundingSphere(); o.receiveShadow = true; o.layers.set(1); group.add(o)
    }
  }
  const thick = [], grass = [], want = low ? 300 : 520
  for (let i = 0; i < 9000 && thick.length < want; i++) {
    const x = -46 + rnd() * 64, z = -34 + rnd() * 82; if (edge.inside(x, z)) continue
    const away = edge.away(x, z), [h, f] = cover(x, z)
    if (away < .5 || away > 22 || f < .4 || rnd() > 1.1 - away / 30) continue
    thick.push([x, z, h, .75 + rnd() * .65, rnd()])
  }
  for (let i = 0; i < 16000 && grass.length < want * 1.5; i++) {
    const x = -24 + rnd() * 42, z = -4 + rnd() * 34, [h, f, mud] = cover(x, z)
    const tuft = Math.sin(x * 1.3 + z * .7) + Math.sin(x * .55 - z * 1.1 + 2) + Math.sin(z * 2.1 + x * .4) * .5
    if (h < .74 || mud > .4 || f > .8 || (f < .10 && tuft < 1.55) || (f >= .10 && tuft < .25) || keep(x, z)) continue
    grass.push([x, z, h, .16 + Math.pow(rnd(), 1.8) * .62, Math.floor(rnd() * 4) / 4])
  }
  plant(thick, quad(3.3, 1.65, [.5, .985, .4125])); plant(grass, quad(1, 1, [.004, .5, .25]))
  return group
}
