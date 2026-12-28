import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import * as shapes from './shapes.js'
import { dosaMaterial, RINGS } from './dosa.js'
import { playScore } from './sound.js'
import { T, LINE } from './story.js'
import { countSlow, countFast, unique } from './count.js'
import './style.css'

const $ = id => document.getElementById(id)
const { PI } = Math
const FLOOR = -1.5
const INK = 0x0d0705
const SLOT = { D: -4.59, O: -1.39, S: 1.48, A: 4.3 }
const BIG = { x: 1.5, y: 2.2, stroke: 0.46 }
const NUMS = unique(1000)
const SLOW = countSlow(NUMS)
const FAST = countFast(NUMS)

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a, b, p) => a + (b - a) * p
const span = (t, a, b) => clamp((t - a) / (b - a))
const smooth = p => p * p * (3 - 2 * p)
const inOut = p => p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2
const out = p => 1 - (1 - p) ** 3
const back = p => p <= 0 ? 0 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2
const rand = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
const wobble = (since, size = 0.22) => since > 0 ? 1 - size * Math.exp(-since * 6) * Math.cos(since * 20) : 1

function buildStage () {
  const renderer = new THREE.WebGLRenderer({ canvas: $('stage'), antialias: true, alpha: true })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = 0.5
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200)

  const key = new THREE.DirectionalLight(0xfff0d8, 3)
  key.position.set(-7, 13, 10)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 45 })
  key.shadow.radius = 5
  key.shadow.normalBias = 0.03
  const rim = new THREE.DirectionalLight(0xffd9a0, 1.6)
  rim.position.set(8, 5, -7)
  const heat = new THREE.PointLight(0xff4a12, 0, 14, 1.6)
  heat.position.set(SLOT.O, 0, 2.4)
  scene.add(key, rim, heat)

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: 0x3a1400, opacity: 0.34 }))
  floor.rotation.x = -PI / 2
  floor.position.y = FLOOR
  floor.receiveShadow = true
  scene.add(floor)
  return { renderer, scene, camera, heat }
}

function buildCast (scene) {
  const ink = new THREE.MeshPhysicalMaterial({ color: INK, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12 })
  const chilli = new THREE.MeshPhysicalMaterial({ color: 0xd41505, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0xff2a00, emissiveIntensity: 0 })
  const white = new THREE.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: 0.15, clearcoat: 1 })
  const black = new THREE.MeshPhysicalMaterial({ color: 0x050303, roughness: 0.08, clearcoat: 1 })
  const ball = new THREE.SphereGeometry(1, 40, 28)

  // root sits at the character's feet so squashing keeps it on the ground.
  function character (geometry, material, base, eyeAt, eyeSize = 0.27) {
    const root = new THREE.Group()
    const body = new THREE.Mesh(geometry, material)
    body.position.y = base
    body.castShadow = body.receiveShadow = true
    root.add(body)
    let eye = null
    if (eyeAt) {
      eye = new THREE.Group()
      eye.position.set(...eyeAt)
      const globe = new THREE.Mesh(ball, white)
      globe.scale.set(eyeSize, eyeSize, eyeSize * 0.55)
      const pupil = new THREE.Mesh(ball, black)
      pupil.scale.set(eyeSize * 0.52, eyeSize * 0.52, eyeSize * 0.3)
      const glint = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: 0xffffff }))
      glint.scale.setScalar(eyeSize * 0.13)
      eye.add(globe, pupil, glint)
      eye.userData = { pupil, glint, size: eyeSize }
      body.add(eye)
    }
    scene.add(root)
    return { root, body, eye }
  }

  const z = shapes.FRONT
  const cast = {
    D: character(shapes.letterD(), ink, 1.5, [0.68, 0.84, z]),
    O: character(shapes.ring(), ink, 1.5, [0.74, 0.8, z]),
    S: character(shapes.letterS(), ink, 1.5, [0, 1.1, z]),
    A: character(shapes.letterA(), ink, 1.5, [0, 1.0, z]),
    L: character(shapes.paren(-1), ink, 0),
    R: character(shapes.paren(1), ink, 0),
    n: character(shapes.letterN(), ink, 0, [0.42, 1.52, z], 0.24),
    two: character(shapes.two(), chilli, 0, [0.2, 1.12, 0.27], 0.17)
  }

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 0.2, 96), new THREE.MeshStandardMaterial({ color: 0x2a211e, roughness: 0.42, metalness: 0.75 }))
  plate.rotation.x = PI / 2
  plate.position.z = -0.1
  plate.receiveShadow = true
  cast.O.body.add(plate)

  const discMaterial = dosaMaterial(1.13)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 128), discMaterial)
  disc.castShadow = true
  scene.add(disc)

  // Takes over from the pan and its dosa when it is time to grow.
  const crisp = character(shapes.growingRing(BIG), ink, 1.5, [0.95, 0.95, z])
  const face = shapes.growingFill(BIG)
  const fill = new THREE.Mesh(face, discMaterial)
  const base = new THREE.Mesh(face, plate.material.clone())
  base.material.shadowSide = THREE.DoubleSide
  fill.receiveShadow = base.receiveShadow = base.castShadow = true
  crisp.body.add(fill, base)
  return { ...cast, plate, disc, discMaterial, crisp, fill, base, chilli }
}

function buildParticles (scene) {
  const puff = document.createElement('canvas')
  puff.width = puff.height = 128
  const g = puff.getContext('2d')
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'rgba(255,255,255,.75)')
  fade.addColorStop(0.45, 'rgba(255,255,255,.3)')
  fade.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
  const map = new THREE.CanvasTexture(puff)
  const smoke = Array.from({ length: 34 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }))
    scene.add(sprite)
    return sprite
  })
  const crumbs = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.1), new THREE.MeshStandardMaterial({ color: 0xe08a24, roughness: 0.6 }), 90)
  crumbs.castShadow = true
  crumbs.frustumCulled = false
  scene.add(crumbs)
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa53a }), 40)
  sparks.frustumCulled = false
  scene.add(sparks)
  return { smoke, crumbs, sparks }
}

const stage = buildStage()
const { renderer, scene, camera, heat } = stage
const cast = buildCast(scene)
const particles = buildParticles(scene)
const dummy = new THREE.Object3D()
const pointer = { x: 0, y: 0, seen: -9 }
const hops = {}
const size = { w: 0, h: 0 }

// Places the camera so a box fills one region of the screen. Region values are 0 to 1 from the top left.
function shot (box, region) {
  const tan = Math.tan(camera.fov * PI / 360)
  const aspect = size.w / size.h
  const dist = Math.max(box.h / ((region.y1 - region.y0) * 2 * tan), box.w / ((region.x1 - region.x0) * 2 * tan * aspect))
  const nx = region.x0 + region.x1 - 1
  const ny = 1 - region.y0 - region.y1
  return { x: box.x - nx * tan * aspect * dist, y: box.y - ny * tan * dist, d: dist }
}

function moveCamera (t) {
  const wide = size.w > size.h
  const word = shot({ x: -0.07, y: 0, w: 11.6, h: 3.6 }, wide ? { x0: 0.12, x1: 0.88, y0: 0.14, y1: 0.8 } : { x0: 0.05, x1: 0.95, y0: 0.2, y1: 0.7 })
  const tall = shot({ x: -0.07, y: BIG.y - 1.5, w: 11.6 + 2 * (BIG.x - 1.5), h: BIG.y * 2 + 0.2 }, wide ? { x0: 0.12, x1: 0.88, y0: 0.07, y1: 0.63 } : { x0: 0.05, x1: 0.95, y0: 0.16, y1: 0.62 })
  const ohBig = { x: 1.3, y: 0.15, w: 9.3, h: 4.1 }
  const intro = shot(ohBig, wide ? { x0: 0.14, x1: 0.86, y0: 0.06, y1: 0.6 } : { x0: 0.05, x1: 0.95, y0: 0.16, y1: 0.5 })
  const work = shot(ohBig, wide ? { x0: 0.035, x1: 0.5, y0: 0.12, y1: 0.88 } : { x0: 0.05, x1: 0.95, y0: 0.05, y1: 0.4 })
  const steps = [[inOut(span(t, T.away, 5.1)), intro], [inOut(span(t, T.bigOEnd - 0.3, T.card + 0.5)), work], [inOut(span(t, T.leave, T.home - 0.2)), word], [out(span(t, T.grow - 0.05, T.grow + 0.6)), tall]]
  let now = word
  for (const [p, next] of steps) now = { x: mix(now.x, next.x, p), y: mix(now.y, next.y, p), d: mix(now.d, next.d, p) }
  const push = 1 + 0.05 * Math.sin(t * 0.5 + 1)
  let shake = 0
  for (const [at, force] of [[T.land, 0.05], [T.square, 0.1], [T.fail, 0.16], [T.home, 0.1], [T.grow, 0.14]]) if (t > at) shake += force * Math.exp(-(t - at) * 7) * Math.sin((t - at) * 70)
  const drift = Math.sin(t * 0.42) * 0.055
  const d = now.d * push
  camera.position.set(now.x + Math.sin(drift) * d, now.y + d * 0.13 + shake, Math.cos(drift) * d)
  camera.lookAt(now.x, now.y + shake, 0)
}

// D and S step back, charge and hit the O from both sides at T.grow. The squeeze shoots it up into Big O.
const growth = t => { const p = span(t, T.grow, T.grow + 0.26); return p < 1 ? out(p) * 1.08 : 1 + 0.08 * Math.exp(-(t - T.grow - 0.26) * 6) * Math.cos((t - T.grow - 0.26) * 17) }
const squeeze = t => { const s = t - T.grow; return s < 0 ? 0 : s < 0.09 ? smooth(s / 0.09) : Math.exp(-(s - 0.09) * 5) * Math.cos((s - 0.09) * 12) }
const REACH = 0.28 // how far a neighbour has to go to touch the O
const windUp = t => (size.w > size.h ? -0.6 : -0.22) * smooth(span(t, T.grow - 0.55, T.grow - 0.22)) // phones have less room
// A steps back with S, then follows it in more gently.
const follow = t => mix(windUp(t), 0, smooth(span(t, T.grow - 0.14, T.grow + 0.2))) + 0.13 * squeeze(t - 0.07)
function shove (t) {
  if (t < T.grow) {
    const rush = span(t, T.grow - 0.2, T.grow) ** 2
    return mix(windUp(t), REACH, rush)
  }
  return REACH * (1 - smooth(span(t, T.grow + 0.09, T.grow + 0.4))) + BIG.x * 0.26 * squeeze(t)
}

function pose (who, x, y, z, squash = 1, tilt = 0) {
  who.root.visible = true
  who.root.position.set(x, FLOOR + y, z)
  who.root.scale.set(2 - squash, squash, 2 - squash)
  who.root.rotation.z = tilt
}

function gaze (who, x, y, open = 1) {
  const { pupil, glint, size: s } = who.eye.userData
  const len = Math.max(1, Math.hypot(x, y))
  const px = x / len * s * 0.42
  const py = y / len * s * 0.42
  pupil.position.set(px, py, s * 0.4)
  glint.position.set(px + s * 0.17, py + s * 0.2, s * 0.68)
  who.eye.scale.set(1, Math.max(0.06, open), 1)
}

const BLINKS = [1.25, 3.45, 6.7, 12.3, 17.2, 21.9]
const blink = (t, i) => {
  const at = t > T.end ? (t + i * 0.06) % 3.7 - 0.2 : null
  const near = at !== null ? Math.abs(at) : Math.min(...BLINKS.map(b => Math.abs(t - b - i * 0.05)))
  return near < 0.09 ? near / 0.09 : 1
}

function openingO (t) {
  const p = span(t, T.roll, T.hop)
  const x = mix(-13, SLOT.O, 1 - (1 - p) ** 1.7)
  const h = span(t, T.hop, T.land)
  return { x, y: Math.sin(h * PI) * 1.5, z: mix(2.3, 0, smooth(h)), spin: -(x - SLOT.O) / 1.5 }
}

function landing (t) {
  const p = span(t, T.flip, T.home)
  return { p, y: Math.sin(p * PI) * 2.6, spin: (1 - smooth(p)) * PI * 6 }
}

function moveLetters (t) {
  const o = openingO(t)
  const flight = landing(t)
  const leave = span(t, T.away, T.away + 0.75) ** 2
  const home = out(span(t, T.leave + 0.35, T.home - 0.1))
  const idle = t > T.end - 1.2
  ;['D', 'S', 'A'].forEach((name, i) => {
    const land = T.drop[name]
    const fall = span(t, land - 0.42, land) ** 2
    const side = name === 'D' ? -1 : 1
    const gone = leave * (1 - home)
    let y = (1 - fall) * 13
    for (const at of [T.land, T.home]) y += Math.max(0, Math.sin(span(t, at + 0.02 + i * 0.03, at + 0.32 + i * 0.03) * PI)) * 0.35
    y += hop(name, t)
    const squash = wobble(t - land) * wobble(t - T.land - 0.32, 0.1) * wobble(t - T.home - 0.32, 0.1) * (1 + 0.1 * squeeze(t) * (name === 'A' ? 0 : 1))
    const push = name === 'A' ? follow(t) : shove(t)
    const lean = t < T.grow ? push * 0.22 : 0.06 * squeeze(t)
    pose(cast[name], SLOT[name] + side * (gone * (24 + i) + growth(t) * (BIG.x - 1.5) - push), y, 0, squash, side * (lean - Math.sin(gone * PI) * 0.35))
    cast[name].root.visible = gone < 1
    const target = t > T.leave ? { x: SLOT.O, y: flight.y + 0.3 } : t > T.roll ? o : { x: SLOT.O, y: 0 }
    const watching = t > land + 0.35 && !(t > T.land + 0.35 && t < T.away) && !idle
    const look = watching ? { x: (target.x - SLOT[name]) * 0.6, y: target.y - 0.6 } : idle ? pointerGaze(t, SLOT[name]) : { x: 0, y: 0 }
    gaze(cast[name], look.x, look.y, blink(t, i))
  })
}

function hop (name, t) {
  const since = t - (hops[name] ?? -9)
  return since > 0 && since < 0.55 ? Math.sin(since / 0.55 * PI) * 1.1 : 0
}

function pointerGaze (t, x) {
  if (performance.now() / 1000 - pointer.seen > 4) return { x: 0, y: 0 }
  return { x: (pointer.x * 7 - x) * 0.45, y: pointer.y * 2 }
}

function program (t) {
  const slow = span(t, T.run, T.fail)
  const fast = span(t, T.rerun, T.golden)
  if (t < T.fall + 0.4) {
    const n = Math.floor(NUMS.length * slow)
    return { fixed: false, n, checks: n * (n - 1) / 2, turns: slow > 0 ? Math.min(RINGS, slow * 14) : 0, cook: span(t, T.run + 0.4, T.burn) + smooth(span(t, T.burn, T.fail + 0.2)), done: slow === 1, running: slow > 0 && slow < 1 }
  }
  const n = Math.floor(NUMS.length * fast)
  return { fixed: true, n, checks: n, turns: fast * RINGS, cook: smooth(span(t, T.rerun + 0.4, T.golden + 0.3)), done: fast === 1, running: fast > 0 && fast < 1 }
}

function moveNotation (t, state) {
  const { O, L, R, n, two, plate, disc, discMaterial, crisp, fill, base, chilli } = cast
  const o = openingO(t)
  const pan = inOut(span(t, T.card - 0.4, T.card + 0.3))
  const flight = landing(t)
  const exit = span(t, T.leave, T.leave + 0.6)
  const dive = exit ** 2 * 12

  const landed = flight.p === 1
  O.root.visible = t > T.roll && !landed
  if (O.root.visible) {
    pose(O, o.x, o.y, o.z, wobble(t - T.land) * wobble(t - T.square, 0.06))
    O.body.rotation.z = o.spin
    O.body.morphTargetInfluences[0] = pan
    O.eye.position.set(mix(0.74, 0.95, pan), mix(0.8, 0.95, pan), shapes.FRONT)
    O.eye.scale.setScalar(1)
    const worry = state.done && !state.fixed
    if (t > T.land && t < T.card) gaze(O, t > T.parenL && t < T.square + 0.5 ? 1 : 0, t > T.n && t < T.square + 0.5 ? 0.7 : 0, blink(t, 1))
    else if (flight.p) gaze(O, 0, 1, 1.15)
    else gaze(O, t < T.land ? 0.4 : -0.6, t < T.land ? 0 : -0.7, worry ? 1.15 : blink(t, 1))
    O.eye.scale.x *= mix(1, 0.62, pan)
    O.eye.scale.y *= mix(1, 0.62, pan)
    plate.visible = pan > 0.01
    plate.scale.set(pan, 1, pan)
  }

  const drop = (who, x, y, at, i, power = 0.24) => {
    who.root.visible = t > at - 0.32 && exit < 1
    if (!who.root.visible) return
    const fall = span(t, at - 0.32, at) ** 2
    pose(who, x, y + (1 - fall) * 9 - dive * (1 + i * 0.12), 0, wobble(t - at, power), exit * (i - 1) * 0.3)
  }
  const close = back(span(t, T.fall + 0.55, T.fall + 1))
  drop(L, 0.98, -0.02, T.parenL, 0)
  drop(n, 2.56, 0, T.n, 1)
  drop(R, mix(5.2, 4.2, close), -0.02, T.parenR, 2)
  if (n.root.visible) gaze(n, t > T.square - 0.3 && t < T.square + 0.7 ? 0.8 : t > T.fall && t < T.fall + 1.4 ? 1 : t > T.card ? -0.9 : 0, t > T.fall + 0.4 ? -0.6 : t > T.square - 0.3 && t < T.square + 0.7 ? 0.8 : 0, blink(t, 2))

  const since = t - T.fall
  drop(two, 4.1, 1.75, T.square, 3, 0.4)
  if (since > 0) {
    // It tips, bounces forward off the floor three times and leaves the frame.
    const bounces = [[0, 0.62, 1.75, 0], [0.62, 1.0, 0, 0.75], [1.0, 1.24, 0, 0.35], [1.24, 3, 0, 0]]
    const [a, b, from, up] = bounces.find(q => since < q[1]) || bounces[3]
    const p = clamp((since - a) / (b - a))
    const y = from ? from * (1 - p * p) + Math.sin(p * PI) * 0.35 : Math.sin(p * PI) * up
    two.root.visible = since < 2.4
    pose(two, 4.1 + since * 0.75 + since ** 3 * 0.9, y + 0.25 * span(since, 0.4, 0.62), since * 1.5, 1, -since * 4.2)
  }
  const strain = state.running && !state.fixed ? state.cook / 2 : 0
  if (since <= 0 && strain) two.root.scale.multiplyScalar(1 + strain * (0.22 + 0.06 * Math.sin(t * 38)))
  chilli.emissiveIntensity = strain * 0.3
  if (two.root.visible) gaze(two, since > -1.3 ? -0.5 : -0.7, since > -1.3 ? -0.9 : 0, since > -1.3 ? 1.25 : blink(t, 3))

  const scraped = state.fixed ? 1 : 1 - inOut(span(t, T.fall - 0.1, T.fall + 0.35))
  disc.visible = t > T.run && !landed && state.turns > 0 && scraped > 0.01
  if (disc.visible) {
    disc.position.set(SLOT.O, FLOOR + 1.5 + flight.y, 0.06 + Math.sin(flight.p * PI) * 2)
    disc.rotation.x = flight.p > 0 ? flight.spin : 0
    disc.scale.setScalar(scraped)
    discMaterial.uniforms.uTurns.value = state.turns >= RINGS ? RINGS + 1 : state.turns
    discMaterial.uniforms.uCook.value = state.cook
    discMaterial.uniforms.uTime.value = t
  }
  crisp.root.visible = landed
  if (landed) {
    const big = growth(t)
    pose(crisp, SLOT.O, hop('O', t), 0, wobble(t - T.home, 0.12))
    crisp.root.scale.x *= 1 - 0.26 * squeeze(t)
    crisp.root.scale.y *= 1 + 0.07 * squeeze(t)
    crisp.body.morphTargetInfluences[0] = fill.morphTargetInfluences[0] = base.morphTargetInfluences[0] = big
    crisp.body.position.y = 1.5 + big * (BIG.y - 1.5)
    fill.position.z = mix(0.06, 0.22, big)
    base.position.z = fill.position.z - 0.05
    discMaterial.uniforms.uTurns.value = RINGS + 1
    discMaterial.uniforms.uCook.value = 1
    crisp.eye.position.set(mix(0.95, (BIG.x - BIG.stroke / 2) * 0.68, big), mix(0.95, (BIG.y - BIG.stroke / 2) * 0.73, big), shapes.FRONT)
    const look = t > T.end - 1.2 ? pointerGaze(t, SLOT.O) : { x: 0, y: 0 }
    const scared = span(t, T.grow - 0.4, T.grow - 0.25) * (1 - span(t, T.grow + 0.5, T.grow + 0.8))
    gaze(crisp, scared ? (t < T.grow - 0.12 ? -1 : 1) * scared : look.x, look.y, scared ? 1 + 0.35 * scared : blink(t, 1))
    const wide = mix(0.62, 1, big)
    crisp.eye.scale.x *= wide
    crisp.eye.scale.y *= wide
  }
  heat.intensity = (t < T.fall ? span(t, T.burn - 0.3, T.fail) * 16 * (1 - span(t, T.typed, T.fall)) : 0) * (0.88 + 0.12 * Math.sin(t * 31))
}

function moveParticles (t) {
  const { smoke, crumbs, sparks } = particles
  const fire = smooth(span(t, T.burn, T.fail)) * (1 - span(t, T.typed, T.fall + 0.3))
  const steam = Math.max(span(t, T.golden - 0.4, T.golden) * (1 - span(t, T.leave, T.leave + 0.3)), span(t, T.home + 0.2, T.home + 0.8)) * 0.42
  smoke.forEach((sprite, i) => {
    const life = (t * (0.32 + rand(i) * 0.2) + rand(i + 50)) % 1
    const strength = fire || steam * (i % 3 === 0 ? 1 : 0)
    sprite.visible = strength > 0.01
    sprite.position.set(SLOT.O + (rand(i + 9) - 0.5) * 1.5 + Math.sin(life * 5 + i) * 0.35, 0.1 + life * 4.6 + growth(t) * 1.3, 0.75 + rand(i + 70) * 0.5)
    sprite.scale.setScalar(0.7 + life * 2.4)
    sprite.material.rotation = i + life * 2
    sprite.material.color.setHex(fire ? 0x1b0d0a : 0xffffff)
    sprite.material.opacity = Math.sin(life * PI) * strength * (fire ? 0.62 : 0.8)
  })
  const toss = (mesh, count, at, origin, power, floor) => {
    const s = t - at
    mesh.visible = s > 0 && s < 3.2
    if (!mesh.visible) return
    for (let i = 0; i < count; i++) {
      const a = rand(i) * PI * 2
      const v = power * (0.4 + rand(i + 30))
      const fallen = origin.y + (1.5 + rand(i + 60) * 4) * power / 3 * s - 5.5 * s * s
      const rest = fallen < FLOOR + 0.05
      dummy.position.set(origin.x + Math.cos(a) * v * Math.min(s, 0.9), Math.max(FLOOR + 0.05, fallen), 0.4 + Math.sin(a) * v * 0.6 * Math.min(s, 0.9))
      dummy.rotation.set(rest ? i : i + s * 9, i * 2 + (rest ? 0 : s * 7), i)
      dummy.scale.setScalar((0.5 + rand(i + 80)) * (floor ? 1 - span(s, 2.6, 3.2) : 1 - span(s, 0.3, 1)))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  toss(crumbs, 90, T.home, { x: SLOT.O, y: -0.9 }, 3.4, true)
  toss(sparks, 40, T.fail, { x: SLOT.O, y: 0 }, 3, false)
}

const set = (el, text) => { if (el.textContent !== text) el.textContent = text }
const chartX = n => 8 + n / NUMS.length * 224
const chartY = c => 112 - c / SLOW * 102
const curve = (n, cost) => {
  let d = `M${chartX(0)} ${chartY(0)}`
  for (let i = 1; i <= 40; i++) d += `L${chartX(n * i / 40).toFixed(1)} ${chartY(cost(n * i / 40)).toFixed(1)}`
  return d
}

function blend (stops) {
  return new THREE.Color(stops[0]).lerpHSL(new THREE.Color(stops[1]), stops[2])
}

function moveOverlay (t, state) {
  const hot = smooth(span(t, T.burn - 0.3, T.fail)) * (1 - smooth(span(t, T.typed, T.fall + 0.25)))
  const fresh = smooth(span(t, T.fall + 0.25, T.rerun + 0.2)) * (1 - smooth(span(t, T.leave - 0.1, T.leave + 0.4)))
  const inner = blend(['#ffc94a', '#ee4a26', hot]).lerpHSL(new THREE.Color('#4fbf78'), fresh)
  const outer = blend(['#f09a12', '#7c1208', hot]).lerpHSL(new THREE.Color('#146b41'), fresh)
  document.body.style.background = `radial-gradient(ellipse 75% 70% at 50% 42%, #${inner.getHexString()}, #${outer.getHexString()})`

  const say = $('bigo')
  const p = out(span(t, T.bigO + 0.75, T.bigO + 1.25)) * (1 - inOut(span(t, T.bigOEnd - 0.35, T.bigOEnd)))
  say.style.opacity = p
  say.style.transform = `translateY(${(1 - p) * 28}px)`

  const card = $('card')
  const show = back(span(t, T.card, T.card + 0.45)) * (1 - inOut(span(t, T.leave - 0.15, T.leave + 0.25)))
  card.style.visibility = show > 0.01 ? 'visible' : 'hidden'
  card.style.opacity = clamp(show * 1.5)
  card.style.transform = `translateY(${(1 - show) * 60}px) scale(${0.92 + show * 0.08})`

  const keys = span(t, T.edit, T.typed) * (LINE.slow.length + LINE.fast.length)
  const typed = keys <= LINE.slow.length ? LINE.slow.slice(0, LINE.slow.length - Math.floor(keys)) : LINE.fast.slice(0, Math.floor(keys - LINE.slow.length))
  set($('expr'), t >= T.typed ? LINE.fast : typed)
  const editing = t > T.edit - 0.5 && t < T.typed + 0.3
  $('expr').classList.toggle('caret', editing)
  const line = $('line')
  line.className = t >= T.typed ? 'good' : t >= T.fail ? 'bad' : ''
  const lit = state.running ? 1 + Math.floor(t * 12) % 3 : -1
  document.querySelectorAll('#code li').forEach((li, i) => li.classList.toggle('lit', i === lit))

  set($('checks'), state.checks.toLocaleString('en-US'))
  $('checks').className = state.done ? state.fixed ? 'good' : 'bad' : ''
  const slowN = state.fixed ? NUMS.length : state.n
  $('slow').setAttribute('d', slowN > 1 ? curve(slowN, n => n * Math.max(0, n - 1) / 2) : '')
  $('fast').setAttribute('d', state.fixed && state.n > 1 ? curve(state.n, n => n) : '')
  $('slowTag').style.opacity = t > T.fail ? 1 : 0
  $('fastTag').style.opacity = t > T.golden ? 1 : 0

  const verdict = state.done ? state.fixed ? ['O(n)', 'Double the input, 2× the work.'] : ['O(n²)', 'Double the input, about 4× the work.'] : ['', '']
  set($('order'), verdict[0])
  set($('meaning'), verdict[1])
  $('verdict').className = state.fixed ? 'good' : 'bad'
  $('verdict').style.opacity = state.done ? 1 : 0

  const tag = out(span(t, T.tag, T.tag + 0.6))
  $('tag').style.opacity = tag
  const door = out(span(t, T.tag + 0.7, T.tag + 1.2))
  $('cook').style.opacity = door
  $('cook').style.visibility = door ? 'visible' : 'hidden'
  $('tag').style.transform = `translateY(${(1 - tag) * 26}px)`
}

function render (t) {
  const w = window.innerWidth
  const h = window.innerHeight
  if (size.w !== w || size.h !== h) {
    Object.assign(size, { w, h })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const state = program(t)
  moveCamera(t)
  moveLetters(t)
  moveNotation(t, state)
  moveParticles(t)
  moveOverlay(t, state)
  renderer.render(scene, camera)
}

let start = 0
let now = 0
let ended = false
let audio = null
let hush = null
let frozen = false

function finish () {
  ended = true
  $('skip').textContent = 'Replay'
}

function tick (stamp) {
  now = Math.max(0, (stamp - start) / 1000)
  if (!ended && now >= T.end) finish()
  render(now)
  requestAnimationFrame(tick)
}

function restart () {
  hush?.()
  hush = null
  ended = false
  start = performance.now()
  $('skip').textContent = 'Skip'
  if (audio) hush = playScore(audio, audio.currentTime + 0.03)
}

$('skip').addEventListener('click', () => {
  if (ended) return restart()
  hush?.()
  hush = null
  start = performance.now() - T.end * 1000
  finish()
})

$('sound').addEventListener('click', async () => {
  if (audio) {
    hush?.()
    hush = null
    audio.close()
    audio = null
  } else {
    audio = new AudioContext()
    await audio.resume()
    restart()
  }
  $('sound').textContent = audio ? 'Sound off' : 'Play with sound'
})

window.addEventListener('pointermove', e => {
  Object.assign(pointer, { x: e.clientX / size.w * 2 - 1, y: 1 - e.clientY / size.h * 2, seen: performance.now() / 1000 })
})

const ray = new THREE.Raycaster()
$('stage').addEventListener('pointerdown', e => {
  if (!ended || frozen) return
  ray.setFromCamera(new THREE.Vector2(e.clientX / size.w * 2 - 1, 1 - e.clientY / size.h * 2), camera)
  for (const [name, who] of [['D', cast.D], ['O', cast.crisp], ['S', cast.S], ['A', cast.A]]) if (ray.intersectObject(who.body).length) hops[name] = now
})

const at = new URLSearchParams(location.search).get('t')
if (at !== null && Number.isFinite(Number(at))) {
  frozen = true
  document.body.classList.add('frozen')
  window.seek = render
  render(Number(at))
  window.addEventListener('resize', () => render(Number(at)))
} else if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  frozen = true
  document.body.classList.add('frozen')
  render(T.end)
  window.addEventListener('resize', () => render(T.end))
} else {
  restart()
  requestAnimationFrame(tick)
}
