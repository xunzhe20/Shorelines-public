import * as THREE from 'three'
import { SKY, U } from './shared.js'

export function createSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...U },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      varying vec3 vD; uniform sampler2D uNoise; uniform float uTime, uNight; ${SKY}
      float hash_(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        vec3 d = normalize(vD), c = skyColor(d); float z = max(d.y, .004);
        vec2 q = d.xz/(z+.12)*vec2(.05, .13) + uTime*.0004;
        float n = texture2D(uNoise, q).r*.55 + texture2D(uNoise, q*2.3+.4).g*.30 + texture2D(uNoise, q*5.1).g*.15;
        float m = smoothstep(.44, .66, n)*smoothstep(.0, .12, z)*smoothstep(1.1, .35, z);
        float k = max(dot(d, uSun), 0.);
        c = mix(c, c*.70 + uGlow*(.45 + 1.8*pow(k, 3.)), m*.8);
        { float s_ = dot(d, uSun); if (uNight < .5) c += (uCore*1.5+vec3(.05, .012, 0.)*step(.05, uCore.r))*(smoothstep(.982, 1., s_) + .8*smoothstep(.9975, .9999, s_));
          else {
            // A moon with its seas, and stars that thin out towards the haze.
            float disc = smoothstep(.99955, .99972, s_), sea_ = texture2D(uNoise, d.xy*7.+d.z*3.).g; c = mix(c, vec3(1.05, 1.02, .92)*mix(.55, 1., smoothstep(.30, .62, sea_)), disc);
            vec3 g_ = d*150., i_ = floor(g_), f_ = fract(g_)-.5; float h_ = hash_(i_), r_ = length(f_-(vec3(hash_(i_+3.1), hash_(i_+7.7), hash_(i_+1.3))-.5)*.5), star = step(.9905, h_)*smoothstep(.16, .02, r_)*(.65+.35*sin(uTime*(1.+h_*400.-396.)+h_*900.));
            float band = exp(-pow(dot(d, normalize(vec3(.62, .38, .68)))*3.2, 2.)); c += (vec3(.85, .90, 1.)*star*(.35+h_*60.-59.4) + vec3(.020, .019, .030)*band*smoothstep(.35, .7, texture2D(uNoise, d.xz*1.3+d.y).r))*smoothstep(.03, .30, z)*(1.-m*.9)*(1.-disc);
          } }
        gl_FragColor = vec4(c, 1.);
      }`
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat)
  sky.frustumCulled = false
  sky.renderOrder = 1 // after everything solid, so it is only worked out where it shows
  return sky
}
