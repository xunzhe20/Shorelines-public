import * as THREE from 'three'
import { U } from './shared.js'

// Draws each moving character from the sun's position every frame, so shadows follow every leg and fall correctly on sand, steps and walls.
// There are four places on the shadow sheet: the visitor, the dog, the cat and the survey robot.
export function createShadows(renderer, size = 512) {
  const map = new THREE.WebGLRenderTarget(size * 4, size, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 12), at = new THREE.Vector3(), face = new THREE.Vector3(), white = new THREE.Color(1, 1, 1), old = new THREE.Color()
  const depth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvoid main(){\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\ngl_Position = projectionMatrix*modelViewMatrix*vec4(transformed, 1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(gl_FragCoord.z, 0., 0., 1.); }' })
  U.uBotMap.value = map.texture
  const cast = object => {
    const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false; object.updateMatrixWorld(true)
    object.traverse(o => {
      if (!o.isMesh || o.userData.noShadow) return
      const c = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.userData.lighter || o.geometry, depth) : new THREE.Mesh(o.geometry, depth)
      if (o.isSkinnedMesh) { c.skeleton = o.skeleton; c.bindMatrix = o.bindMatrix; c.bindMatrixInverse = o.bindMatrixInverse; c.bindMode = 'detached' }
      c.matrixAutoUpdate = false; c.matrixWorld = o.matrixWorld; c.frustumCulled = false; scene.add(c)
    })
    return scene
  }
  const casts = new Map()
  // `list` holds up to four { object, reach, lift } entries. Hidden ones are skipped.
  return (list, camera) => {
    const before = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(); renderer.getClearColor(old)
    renderer.setRenderTarget(map); map.scissorTest = false; map.viewport.set(0, 0, size * 4, size); renderer.setClearColor(white, 1); renderer.clear(); renderer.autoClear = false
    for (let i = 0; i < 4; i++) {
      const a = list[i], m = U.uBotMat.value[i], v = U.uBotAt.value[i]
      // Whoever is far off, or well behind the visitor, needs no shadow drawn.
      if (a) { at.copy(a.object.position).sub(camera.position); at.y = 0 } const d = at.length(); camera.getWorldDirection(face).setY(0).normalize()
      if (!a || !a.object.visible || d > 19 || at.dot(face) < -5.5) { v.set(0, -999, 0, 0); continue }
      if (!casts.has(a.object)) casts.set(a.object, cast(a.object))
      a.object.updateMatrixWorld(true)
      at.copy(a.object.position); at.y += a.lift; v.set(at.x, at.y, at.z, a.reach); cam.left = cam.bottom = -a.reach; cam.right = cam.top = a.reach; cam.updateProjectionMatrix()
      cam.position.copy(at).addScaledVector(U.uSun.value, 4); cam.lookAt(at); cam.updateMatrixWorld(true)
      m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      map.viewport.set(i * size, 0, size, size); renderer.setRenderTarget(map); renderer.render(casts.get(a.object), cam)
    }
    renderer.autoClear = auto; renderer.setClearColor(old, alpha); renderer.setRenderTarget(before)
  }
}
