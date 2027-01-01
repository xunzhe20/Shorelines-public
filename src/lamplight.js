import * as THREE from 'three'
import { U } from './shared.js'

// What every lamp gives to its surroundings, worked out once and kept in one small picture seen from above. Looking it up costs the same for one lamp or fifty.
// Red: lamps that stay on. Green: the hut, which has a switch. Blue: the fire, which flickers. Alpha: how high the light sits.
const N = 256, X0 = -27, Z0 = -30, SIZE = 58
export function createLamplight(lamps, fires, hut, terrain, places) {
  const data = new Uint16Array(N * N * 4), half = THREE.DataUtils.toHalfFloat, list = lamps.map(([x, y, z, w]) => ({ x, z: -y, y: z, w, c: fires.some(f => Math.hypot(f[0] - x, f[1] - y) < .3) ? 2 : hut && Math.hypot(hut.x - x, hut.z + y) < 2.4 && z > 2.2 ? 1 : 0 }))
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = X0 + (i + .5) / N * SIZE, z = Z0 + (j + .5) / N * SIZE, g = Math.max(terrain.heightAt(x, z), -.2), s = [0, 0, 0]; let high = 0, sum = 0
    for (const l of list) { const dx = l.x - x, dz = l.z - z, r = dx * dx + dz * dz; if (r > 90) continue; const up = Math.max(.2, l.y - g), q = r + up * up, k = l.w / (q + .9) * (.35 + .65 * up / Math.sqrt(q)) * Math.max(0, 1 - r / 90); s[l.c] += k; high += l.y * k; sum += k }
    const o = (j * N + i) * 4; for (let c = 0; c < 3; c++) data[o + c] = half(s[c]); data[o + 3] = half(sum ? high / sum : 0)
  }
  const map = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true
  U.uGlowMap.value = map; U.uGlowAt.value.set(-X0 / SIZE, -Z0 / SIZE, 1 / SIZE, 1 / SIZE)

  // A soft halo round each flame or bulb.
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(l => [l.x, l.y, l.z]), 3)); geo.setAttribute('aK', new THREE.Float32BufferAttribute(list.flatMap(l => [l.w, l.c]), 2))
  const halo = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uHalo: U.uHalo, uNight: U.uNight, uHut: U.uHut, uBlaze: U.uBlaze, uTime: U.uTime, uPx: { value: 800 } },
    vertexShader: 'attribute vec2 aK; uniform vec2 uHalo; uniform float uNight, uHut, uTime, uPx, uBlaze; varying float v; void main(){ vec4 p = viewMatrix*vec4(position, 1.); p.xyz *= 1.-.16/max(length(p.xyz), .3); gl_Position = projectionMatrix*p; float on = aK.y == 1. ? uHut : aK.y == 2. ? uBlaze*(.82+.18*sin(uTime*11.3)*sin(uTime*7.1)) : 1.; v = uHalo.x*uNight*on*sqrt(aK.x)*smoothstep(.5, 2.2, -p.z)*smoothstep(75., 20., -p.z); gl_PointSize = min(uPx*uHalo.y*(.34+.20*aK.x)/max(-p.z, .3), uPx*.5); }',
    fragmentShader: 'varying float v; void main(){ float r = length(gl_PointCoord-.5)*2.; float g = exp(-r*r*5.)*smoothstep(1., .5, r); gl_FragColor = vec4(vec3(1., .50, .19)*g*v*.20, 1.); }' }))
  halo.frustumCulled = false; halo.renderOrder = 7; halo.layers.set(1)
  return { halo, update(px) { halo.visible = U.uNight.value > .02 && U.uHalo.value.x > 0; halo.material.uniforms.uPx.value = px } }
}
