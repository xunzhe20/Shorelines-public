import * as THREE from 'three'
import { patch } from './shared.js'

// The height grid is used three times: to draw the land, to shade the water's edge and to walk on.
export function createTerrain(heights, masks, grid, tex) {
  const { x0, y0, st, nx, ny } = grid
  const H = new Float32Array(nx * ny)
  for (let i = 0; i < H.length; i++) H[i] = heights[i] / 65535 * 8 - 4

  const heightAt = (x, z) => {
    const u = THREE.MathUtils.clamp((x - x0) / st, 0, nx - 1.001), v = THREE.MathUtils.clamp((-z - y0) / st, 0, ny - 1.001)
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + nx] * (1 - a) + H[k + nx + 1] * a) * b
  }

  const pos = new Float32Array(nx * ny * 3), nor = new Float32Array(nx * ny * 3)
  for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) {
    pos.set([x0 + i * st, H[k], -(y0 + j * st)], k * 3)
    const dx = (H[k + (i < nx - 1 ? 1 : 0)] - H[k - (i ? 1 : 0)]) / (2 * st), dy = (H[k + (j < ny - 1 ? nx : 0)] - H[k - (j ? nx : 0)]) / (2 * st)
    const l = Math.hypot(dx, dy, 1)
    nor.set([-dx / l, 1 / l, dy / l], k * 3)
  }
  // Cut into tiles so land behind the camera is not drawn.
  const shared = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), aMask: new THREE.BufferAttribute(masks, 3, true) }
  const mat = patch(new THREE.MeshStandardMaterial(), {
    key: 'ground', lamps: 'ground',
    uniforms: { uSandN: { value: tex.sand }, uRipN: { value: tex.ripple } },
    vertexHead: 'attribute vec3 aMask; varying vec3 vM;', vertex: 'vM = aMask;',
    head: 'varying vec3 vM; uniform vec2 uContact; uniform vec4 uStand[6]; uniform sampler2D uSandN, uRipN; float gWet, gMud, gFor; ',
    color: `
      vec2 p = vW.xz;
      vec3 a0 = texture2D(uNoise, p*.018).rgb, a1 = texture2D(uNoise, p*.10+.3).rgb, a2 = texture2D(uNoise, p*.62).rgb;
      // Fine grain fades out with distance instead of turning into a repeating pattern.
      float away = smoothstep(9., 34., length(vW-cameraPosition)); vec3 a3 = mix(a2.gbr, vec3(.5), .35); vec2 dx_ = dFdx(p)*2.7, dy_ = dFdy(p)*2.7; if (away < 1.) a3 = mix(textureGrad(uNoise, p*2.7, dx_, dy_).rgb, a3, away);
      float h = vW.y - uLevel + (a1.r-.5)*.10;
      gMud = smoothstep(.22, .62, vM.r + (a2.g-.5)*.7);
      gFor = smoothstep(.40, .75, vM.g + (a1.g-.5)*.9);
      vec3 sand = mix(vec3(.36,.265,.165), vec3(.60,.48,.33), smoothstep(.25, .75, a0.g*.4+a1.r*.6));
      sand *= mix(.72, 1.12, a3.b);
      sand = mix(sand, vec3(.17,.12,.075), smoothstep(.72, .80, a3.g)*.55);
      vec3 mud = mix(vec3(.070,.050,.034), vec3(.19,.138,.088), smoothstep(.2, .8, a2.g*.6+a3.b*.4));
      vec3 litter = mix(vec3(.035,.024,.013), vec3(.21,.115,.045), smoothstep(.40, .62, a3.g));
      litter = mix(litter, vec3(.07,.07,.025), smoothstep(.60, .75, a2.r));
      vec3 moss = mix(vec3(.030,.045,.014), vec3(.085,.105,.032), a1.b); litter = mix(litter, moss, smoothstep(.46, .66, a1.r*.6+a2.b*.4)*.75);
      vec3 c = mix(mix(sand, mud, gMud), litter, gFor);
      float rain = uRain*smoothstep(.40, .62, a1.g*.55+a0.r*.45)*(1.-gMud*.6);
      gWet = clamp(1.30 - h*4.4, 0., 1.);
      float damp = clamp(1.45 - h*2.5, 0., 1.);
      c *= mix(vec3(1.), vec3(.62,.58,.54), rain);
      gWet = max(gWet, rain*.50);
      c *= mix(vec3(1.), vec3(.74,.70,.66), damp*.6);
      c *= mix(vec3(1.), vec3(.58,.55,.52), gWet*.8);
      c = mix(c, vec3(.045,.085,.075), clamp(-h*.55, 0., .85));
      // Contact shadows: worked out beforehand for everything that stands still, and a soft patch under each body that moves.
      c *= 1.-.66*min(vM.b*uContact.x, 1.4);
      if (uContact.y > 0.) { float s_ = 0.; for (int i = 0; i < 6; i++) { vec2 d_ = vW.xz-uStand[i].xy; float q_ = dot(d_, d_)/(uStand[i].z*uStand[i].z); if (q_ < 1. && abs(vW.y-uStand[i].w) < .5) s_ = max(s_, (1.-q_)*(1.-q_)); } c *= 1.-.62*s_*min(uContact.y, 1.5); }
      diffuseColor.rgb = c;`,
    rough: 'mix(.95, mix(.20, .34, gMud), smoothstep(.45, 1., gWet))',
    normal: `{
      vec3 Nw = normalize(inverseTransformDirection(normal, viewMatrix));
      float near = max(exp(-length(vW-cameraPosition)*.06)-.14, 0.)*1.16; vec2 u_ = dFdx(vW.xz), v_ = dFdy(vW.xz); if (near > 0.) {
      vec2 g = (textureGrad(uSandN, vW.xz*.85, u_*.85, v_*.85).xy-.5)*(1.-gWet*.75)*1.1 + (textureGrad(uSandN, vW.xz*.21, u_*.21, v_*.21).xy-.5)*.7*(1.-gWet*.6);
      float lvl = vW.y-uLevel;
      float rip = smoothstep(.42, .22, lvl)*smoothstep(-1., -.2, lvl)*(1.-gMud); if (rip > .01) {
      g += (textureGrad(uRipN, vW.xz*.42, u_*.42, v_*.42).xy-.5)*rip*smoothstep(.48, .62, textureGrad(uNoise, vW.xz*.035, u_*.035, v_*.035).r); }
      if (gMud > .01) g += (textureGrad(uSandN, vW.xz*.45, u_*.45, v_*.45).xy-.5)*gMud*1.6;
      normal = normalize((viewMatrix*vec4(normalize(Nw + vec3(g.x, 0., g.y)*near), 0.)).xyz); }
    }`,
    light: 'reflectedLight.directSpecular *= .30; reflectedLight.indirectSpecular *= mix(.62, .2, vM.b)*mix(.35, 1., smoothstep(.93, .995, normalize(inverseTransformDirection(normal, viewMatrix)).y)); '
  })
  // Every tile also has a coarse version with the same edge, so near and far tiles meet without a gap. The water mirror only ever sees the coarse one.
  const coarse = (i0, i1, j0, j1) => {
    const out = [], S = 4
    for (let j = j0; j < j1; j += S) for (let i = i0; i < i1; i += S) {
      const a = Math.min(i + S, i1), b = Math.min(j + S, j1), rim = [], v = (x, y) => y * nx + x, side = (n, edge, f) => { for (let q = 0; q < n; q += edge ? 1 : n) rim.push(f(q)) }
      side(a - i, j === j0, q => v(i + q, j)); side(b - j, a === i1, q => v(a, j + q)); side(a - i, b === j1, q => v(a - q, b)); side(b - j, i === i0, q => v(i, b - q))
      const c = v((i + a) >> 1, (j + b) >> 1), clean = rim.filter(k => k !== c)
      if (clean.length === rim.length) for (let q = 0; q < rim.length; q++) out.push(c, rim[q], rim[(q + 1) % rim.length]); else for (let q = 1; q < clean.length - 1; q++) out.push(clean[0], clean[q], clean[q + 1])
    }
    return new Uint32Array(out)
  }
  const mesh = new THREE.Group(), T = 44, tiles = []
  for (let tj = 0; tj < ny - 1; tj += T) for (let ti = 0; ti < nx - 1; ti += T) {
    const j1 = Math.min(tj + T, ny - 1), i1 = Math.min(ti + T, nx - 1), index = new Uint32Array((j1 - tj) * (i1 - ti) * 6), box = new THREE.Box3(), v = new THREE.Vector3()
    let q = 0
    for (let j = tj; j < j1; j++) for (let i = ti; i < i1; i++) {
      const a = j * nx + i
      index[q++] = a; index[q++] = a + 1; index[q++] = a + nx + 1; index[q++] = a; index[q++] = a + nx + 1; index[q++] = a + nx
      if (!((i + j) % 3)) box.expandByPoint(v.fromArray(pos, a * 3))
    }
    const geo = new THREE.BufferGeometry(); for (const k in shared) geo.setAttribute(k, shared[k])
    geo.setIndex(new THREE.BufferAttribute(index, 1)); geo.boundingSphere = box.expandByScalar(.8).getBoundingSphere(new THREE.Sphere())
    const tile = new THREE.Mesh(geo, mat); tile.layers.set(1); mesh.add(tile)
    const rough = new THREE.BufferGeometry(); for (const k in shared) rough.setAttribute(k, shared[k]); rough.boundingSphere = geo.boundingSphere; rough.setIndex(new THREE.BufferAttribute(coarse(ti, i1, tj, j1), 1))
    const far = new THREE.Mesh(rough, mat); far.layers.set(2); mesh.add(far); tiles.push({ tile, far, at: geo.boundingSphere })
  }
  // Called now and then with the visitor's place.
  const detail = (p, reach) => { for (const { tile, far, at } of tiles) { const near = Math.hypot(at.center.x - p.x, at.center.z - p.z) - at.radius < reach; tile.visible = near; near ? far.layers.set(2) : far.layers.enable(1) } }
  // Ground cover at a point: 0 to 1 for mud and forest floor.
  const maskAt = (x, z) => {
    const i = Math.round((x - x0) / st), j = Math.round((-z - y0) / st)
    if (i < 0 || j < 0 || i >= nx || j >= ny) return null
    const k = (j * nx + i) * 3; return [masks[k] / 255, masks[k + 1] / 255]
  }

  const half = new Uint16Array(nx * ny)
  for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(H[i])
  const map = new THREE.DataTexture(half, nx, ny, THREE.RedFormat, THREE.HalfFloatType)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  return { mesh, detail, material: mat, heightAt, maskAt, heightMap: map, grid }
}
