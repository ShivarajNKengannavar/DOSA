import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import * as shapes from './shapes.js'
import { dosaMaterial, RINGS } from './dosa.js'

const { PI } = Math
const clamp = v => Math.min(1, Math.max(0, v))
const smooth = p => p * p * (3 - 2 * p)
const WALL = -0.62

// width, geometry, and for exponents a lift and scale
const GLYPHS = {
  '(': [1, () => shapes.paren(-1)],
  ')': [1, () => shapes.paren(1)],
  n: [2, shapes.letterN],
  l: [0.72, shapes.letterL],
  o: [2, shapes.letterRound],
  g: [2, shapes.letterG],
  1: [1.35, shapes.one],
  2: [2.5, shapes.two, { scale: 2.2 }],
  '?': [1.9, shapes.question],
  '²': [1.12, shapes.two, { y: 1.75, hot: true }],
  '³': [1.12, shapes.three, { y: 1.75, hot: true }],
  'ⁿ': [1.15, shapes.letterN, { y: 1.75, scale: 0.56, hot: true }]
}
const SPELL = {
  '1': '(1)', 'log n': '(log n)', n: '(n)', 'n log n': '(n log n)', 'n²': '(n²)', 'n³': '(n³)', '2ⁿ': '(2ⁿ)'
}

// The intro's O and notation as a live sign: it cooks and respells itself from the learner's code.
export function createHero (canvas) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = 0.5
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 100)
  const key = new THREE.DirectionalLight(0xfff0d8, 3)
  key.position.set(-6, 10, 11)
  key.target.position.set(6, 1, 0)
  key.position.x += 6
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 8, bottom: -8, near: 1, far: 40 })
  key.shadow.radius = 6
  key.shadow.normalBias = 0.03
  const heat = new THREE.PointLight(0xff4a12, 0, 12, 1.6)
  heat.position.set(1.5, 1.5, 2.4)
  scene.add(key, key.target, heat)

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.ShadowMaterial({ color: 0x3a1400, opacity: 0.32 }))
  wall.position.z = WALL
  wall.receiveShadow = true
  scene.add(wall)

  const ink = new THREE.MeshPhysicalMaterial({ color: 0x0d0705, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12 })
  const chilli = new THREE.MeshPhysicalMaterial({ color: 0xd41505, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 })
  const solid = mesh => { mesh.castShadow = mesh.receiveShadow = true; return mesh }

  const pan = new THREE.Group()
  pan.position.set(1.5, 1.5, 0)
  const rim = solid(new THREE.Mesh(shapes.ring(), ink))
  rim.morphTargetInfluences[0] = 1
  const plate = solid(new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 0.2, 96), new THREE.MeshStandardMaterial({ color: 0x2a211e, roughness: 0.42, metalness: 0.75 })))
  plate.rotation.x = PI / 2
  plate.position.z = -0.1
  const batter = dosaMaterial(1.13)
  const disc = solid(new THREE.Mesh(new THREE.CircleGeometry(1.2, 128), batter))
  disc.receiveShadow = false
  pan.add(rim, plate, disc)
  scene.add(pan)

  const puff = document.createElement('canvas')
  puff.width = puff.height = 64
  const g = puff.getContext('2d')
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  fade.addColorStop(0, 'rgba(255,255,255,.7)')
  fade.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 64, 64)
  const map = new THREE.CanvasTexture(puff)
  const smoke = Array.from({ length: 16 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }))
    s.visible = false
    scene.add(s)
    return s
  })
  const steam = Array.from({ length: 14 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, color: 0xfff6e2 }))
    scene.add(s)
    return s
  })
  const born = performance.now() / 1000 + 0.25
  let hot = 0

  const cache = {}
  const geometry = c => (cache[c] ||= GLYPHS[c][1]())
  let glyphs = []
  let leaving = []
  let spelled = null
  let view = null
  let aim = null
  const cookState = { from: 0, to: 0, at: -9 }
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
  let looping = false
  let until = 0
  let last = 0

  function wake (seconds) {
    until = Math.max(until, performance.now() / 1000 + seconds)
    if (!looping) { looping = true; last = performance.now() / 1000; requestAnimationFrame(frame) }
  }

  function spell (order) {
    const text = SPELL[order] || '(?)'
    if (text === spelled) return
    const now = performance.now() / 1000
    const first = spelled === null
    spelled = text
    const old = [...glyphs]
    glyphs = []
    let x = 3.42
    let fresh = 0
    for (const c of text) {
      if (c === ' ') { x += 0.72; continue }
      const [width, , extra = {}] = GLYPHS[c]
      const at = x + width / 2
      x += width + 0.26
      const match = old.findIndex(q => q.c === c)
      if (match >= 0) {
        const kept = old.splice(match, 1)[0]
        kept.x = at
        glyphs.push(kept)
        continue
      }
      const mesh = solid(new THREE.Mesh(geometry(c), extra.hot ? chilli : ink))
      mesh.scale.setScalar(extra.scale || 1)
      mesh.position.set(at, extra.y || 0, 0)
      scene.add(mesh)
      glyphs.push({ c, mesh, x: at, y: extra.y || 0, scale: extra.scale || 1, born: calm || first ? -9 : now + fresh++ * 0.07 })
    }
    for (const q of old) leaving.push({ ...q, gone: now })
    aim = { width: x }
    if (!view) view = { ...aim }
    wake(2)
  }

  function place () {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const ratio = Math.min(devicePixelRatio || 1, 2)
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const tan = Math.tan(camera.fov * PI / 360)
    const d = Math.max(5.7 / (2 * tan), (view.width + 1.7) / (2 * tan * camera.aspect))
    const half = d * tan * camera.aspect
    const cx = half - 0.95
    camera.position.set(cx + mouse.sx * 1.5, 1.5 + mouse.sy * 0.9 + 0.7, d)
    camera.lookAt(cx, 1.5, 0)
  }

  function frame () {
    const now = performance.now() / 1000
    const dt = Math.min(0.05, now - last)
    last = now
    const ease = calm ? 1 : 1 - Math.exp(-dt * 9)
    view.width += (aim.width - view.width) * ease
    mouse.sx += (mouse.x - mouse.sx) * ease * 0.6
    mouse.sy += (mouse.y - mouse.sy) * ease * 0.6

    for (const q of glyphs) {
      const age = now - q.born
      const p = clamp(age / 0.3)
      q.mesh.visible = age >= 0
      q.mesh.position.x += (q.x - q.mesh.position.x) * ease
      q.mesh.position.z = (1 - p * p) * 9
      const hit = age > 0.3 ? 0.16 * Math.exp(-(age - 0.3) * 7) * Math.cos((age - 0.3) * 24) : 0
      q.mesh.scale.set(q.scale * (1 + hit), q.scale * (1 + hit), q.scale * (1 - hit))
      q.mesh.rotation.x = (1 - p) * -0.7
    }
    leaving = leaving.filter(q => {
      const age = now - q.gone
      if (age > 1 || calm) { scene.remove(q.mesh); return false }
      q.mesh.position.set(q.mesh.position.x + dt * 1.2, q.y + Math.sin(Math.min(1, age * 4) * PI) * 0.25 - 14 * age * age, 0.9 * age)
      q.mesh.rotation.z = -age * 3.4
      return true
    })

    const p = calm ? 1 : clamp((now - cookState.at) / 0.95)
    batter.uniforms.uCook.value = cookState.from + (cookState.to - cookState.from) * smooth(p)
    batter.uniforms.uTime.value = now
    batter.uniforms.uTurns.value = RINGS + 1
    const toss = cookState.to === 1 && cookState.from !== 1 ? Math.sin(p * PI) : 0
    disc.position.z = 0.06 + toss * 2.2
    disc.rotation.x = toss ? smooth(p) * PI * 2 : 0
    const burnt = cookState.to === 2 ? now - cookState.at : 99
    const roll = calm ? 1 : clamp((now - born) / 1.1)
    const left = (1 - roll) ** 3
    pan.position.x = 1.5 - left * 9
    pan.rotation.z = left * 9 / 1.6 + (roll === 1 && now - born < 2 ? Math.sin((now - born - 1.1) * 14) * 0.07 * Math.exp((now - born - 1.1) * -5) : 0)
    if (burnt < 1) pan.rotation.z = Math.sin(burnt * 45) * 0.05 * (1 - burnt)
    const warm = calm || cookState.to !== 1 ? 0 : clamp((now - cookState.at - 0.6) / 1.2) * clamp((hot - now) / 3)
    steam.forEach((s, i) => {
      const life = (now * 0.2 + i * 0.618) % 1
      s.visible = warm > 0.01
      s.position.set(pan.position.x + Math.sin(i * 2.4) * 0.6 + Math.sin(life * 5 + i) * 0.22, 1.7 + life * 2.7, 0.9)
      s.scale.set(0.45 + life * 1.1, 0.9 + life * 1.8, 1)
      s.material.opacity = Math.sin(life * PI) * warm * 0.34
    })
    heat.intensity = burnt < 4 ? 14 * clamp(burnt * 2) * (1 - clamp((burnt - 2) / 2)) * (0.88 + 0.12 * Math.sin(now * 31)) : 0
    smoke.forEach((s, i) => {
      const life = (burnt * 0.55 + i * 0.618) % 1
      const strength = calm ? 0 : clamp(burnt * 1.5) * (1 - clamp((burnt - 2.4) / 1.4))
      s.visible = strength > 0.01
      s.position.set(1.5 + Math.sin(i * 5 + life * 4) * 0.6, 1.6 + life * 2.8, 0.8)
      s.scale.setScalar(0.6 + life * 1.7)
      s.material.color.setHex(0x1b0d0a)
      s.material.opacity = Math.sin(life * PI) * strength * 0.6
    })

    place()
    renderer.render(scene, camera)
    const settling = Math.abs(mouse.x - mouse.sx) + Math.abs(mouse.y - mouse.sy) > 0.004
    if (now < until || settling) requestAnimationFrame(frame)
    else looping = false
  }

  function cook (value) {
    if (value === cookState.to) return
    cookState.from = batter.uniforms.uCook.value
    cookState.to = value
    cookState.at = performance.now() / 1000
    if (value === 1) hot = cookState.at + 12
    wake(value === 2 ? 4.2 : value === 1 && !calm ? 12 : 1.3)
  }

  batter.uniforms.uCook.value = 0
  spell(null)
  wake(2.6)
  new ResizeObserver(() => wake(0.1)).observe(canvas)
  if (!calm) window.addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; wake(0.05) })
  return { cook, spell }
}
