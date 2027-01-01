import { U } from './shared.js'

// Haze, cloud shadows, light glow and contact shadows: the parts of the atmosphere that live in the world itself rather than in the finishing shader.
export const AIR = {
  fog: { on: true, density: 1.15, start: 9, height: .09, most: .97 },
  clouds: { on: true, amount: 1, size: 1, speed: 1.6 },
  halos: { on: true, amount: 1, size: 1 },
  contact: { on: true, ground: 1, figures: 1 }
}
export function createAir() {
  const values = structuredClone(AIR), base = { fog: .006, cloud: 0 }; let off = false, saving = false
  const apply = () => {
    const { fog: f, clouds: c, halos: h, contact: k } = values, on = q => !off && q.on
    U.uFog.value = on(f) ? base.fog * f.density : 0; U.uFogP.value.set(f.start, f.height, f.most)
    U.uCloud.value = on(c) && !saving ? base.cloud * c.amount : 0; U.uCloudP.value.set(.011 / c.size, .0032 * c.speed, .0011 * c.speed)
    U.uHalo.value.set(on(h) ? h.amount : 0, h.size); U.uContact.value.set(on(k) ? k.ground : 0, on(k) && !saving ? k.figures : 0)
  }
  return {
    values, apply, look(l) { base.fog = l.fog; base.cloud = l.cloud ?? 0; apply() },
    // Used by the before-and-after, and by devices that cannot keep up.
    bypass(v) { off = v; apply() }, save(v) { saving = v; apply() },
    // Whoever stands on the ground darkens it a little right under them, whatever the light.
    stand(list) { for (let i = 0; i < 6; i++) { const q = list[i], v = U.uStand.value[i]; q ? v.set(q[0].x, q[0].z, q[1], q[0].y) : v.set(0, 0, .001, -99) } }
  }
}
