import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { U } from './shared.js'

// Nothing that stands still ever changes its shadow, so three.js draws the shadow picture once for each light.
// It is then copied into a depth texture that the graphics chip can compare and soften by itself, which needs 5 reads per pixel instead of 17.
export function createSunMap(renderer, scene, sun, size) {
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter
  const map = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth }), tiny = new THREE.WebGLRenderTarget(4, 4), plain = new THREE.MeshBasicMaterial(), nowhere = new THREE.PerspectiveCamera(1, 1, .1, .2)
  const copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthFunc: THREE.AlwaysDepth, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: '#include <packing>\nvarying vec2 v; uniform sampler2D t; void main(){ gl_FragDepth = unpackRGBAToDepth(texture2D(t, v)); gl_FragColor = vec4(1.); }' }))
  nowhere.layers.enable(1); nowhere.position.set(0, 900, 0); nowhere.lookAt(0, 1800, 0); nowhere.updateMatrixWorld()
  U.uSunMap.value = depth
  return hide => {
    const seen = hide.map(o => o.visible); hide.forEach(o => { o.visible = false }); const target = renderer.getRenderTarget()
    sun.castShadow = true; scene.overrideMaterial = plain; renderer.shadowMap.needsUpdate = true
    renderer.setRenderTarget(tiny); renderer.render(scene, nowhere)
    U.uSunMat.value.copy(sun.shadow.matrix); copy.material.uniforms.t.value = sun.shadow.map.texture; renderer.setRenderTarget(map); copy.render(renderer)
    sun.castShadow = false; scene.overrideMaterial = null; sun.shadow.map.dispose(); sun.shadow.map = null; renderer.setRenderTarget(target); hide.forEach((o, i) => { o.visible = seen[i] })
  }
}
