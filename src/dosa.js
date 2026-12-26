import { DoubleSide, MeshStandardMaterial } from 'three'

export const RINGS = 5

// Batter, golden dosa and charcoal are one material: `cook` runs 0 raw, 1 golden, 2 burnt.
export function dosaMaterial (radius) {
  const uniforms = { uRadius: { value: radius }, uTurns: { value: RINGS + 1 }, uCook: { value: 1 }, uTime: { value: 0 }, uEmber: { value: 1 } }
  const material = new MeshStandardMaterial({ roughness: 0.6, metalness: 0, side: DoubleSide })
  material.uniforms = uniforms
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSpot; varying vec3 vAxisX; varying vec3 vAxisY; varying float vFace;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSpot = position; vFace = abs(normal.z);
        mat3 own = mat3(1.);
        #ifdef USE_INSTANCING
          own = mat3(instanceMatrix);
        #endif
        vAxisX = normalize(normalMatrix * own * vec3(1., 0., 0.));
        vAxisY = normalize(normalMatrix * own * vec3(0., 1., 0.));`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSpot; varying vec3 vAxisX; varying vec3 vAxisY; varying float vFace;
        uniform float uRadius, uTurns, uCook, uTime, uEmber;
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
        }
        float fbm(vec2 p) { return noise(p) * .5 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .2; }
        float groove(vec2 p) {
          float turn = atan(p.y, p.x) / 6.2831853 + .5;
          return .5 + .5 * cos(6.2831853 * (length(p) * ${RINGS}. - turn));
        }
        float relief(vec2 p) { return groove(p) * .055 + fbm(p * 9.) * .05 + noise(p * 38.) * .012; }
        vec3 srgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255., vec3(2.2)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 spot = vSpot.xy / uRadius;
        float reach = length(spot);
        float turn = atan(spot.y, spot.x) / 6.2831853 + .5;
        float arm = max(0., floor(reach * ${RINGS}. - turn + .5)) + turn;
        float edge = (noise(spot * 7.) - .5) * .05;
        if (arm > uTurns || reach + edge > min(1.02, (uTurns + .55) / ${RINGS}.)) discard;
        float side = 1. - smoothstep(.3, .8, vFace);
        vec2 grain = spot + side * vSpot.z * vec2(4.3, -3.1);
        float patches = fbm(grain * 3.2 + 4.);
        float fine = mix(fbm(grain * 13.), .42, side * .75);
        float valley = mix(1. - groove(spot), .25 + .5 * smoothstep(.02, .1, abs(vSpot.z)), side);
        vec3 raw = mix(srgb(255., 244., 214.), srgb(232., 208., 156.), valley * .7);
        float brown = clamp(valley * .55 + patches * .75 + fine * .35 - .42 + smoothstep(.8, 1., reach) * mix(.35, .6, side), 0., 1.);
        vec3 gold = mix(srgb(246., 170., 58.), srgb(140., 54., 10.), brown);
        gold = mix(gold, srgb(84., 30., 8.), smoothstep(.58, .76, fine) * .8);
        vec3 burnt = mix(srgb(34., 24., 21.), srgb(8., 6., 6.), fine);
        float cooked = smoothstep(0., 1., clamp(uCook * 1.6 - patches * .6, 0., 1.));
        float front = (uCook - 1.) * 1.7 - patches * .7;
        float charred = smoothstep(0., .12, front);
        diffuseColor.rgb = mix(mix(raw, gold, cooked), burnt, charred);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(.32, .5, cooked), .95, charred);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float d = .006;
        vec2 slope = vec2(relief(spot + vec2(d, 0.)) - relief(spot - vec2(d, 0.)), relief(spot + vec2(0., d)) - relief(spot - vec2(0., d))) / (2. * d);
        normal = normalize(normal - (vAxisX * slope.x + vAxisY * slope.y) * .55 * smoothstep(.5, .95, vFace));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float ember = smoothstep(-.02, .06, front) * (1. - smoothstep(.08, .3, front));
        totalEmissiveRadiance += vec3(1., .22, .02) * ember * uEmber * (2.2 + sin(uTime * 17. + patches * 40.));`)
  }
  return material
}
