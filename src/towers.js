import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { dosaMaterial } from './dosa.js'
import { h } from './view.js'

const { PI } = Math
const T = 0.2 // one dosa's thickness
const GAP = 2.55
const NIGHT = new THREE.Color('#1b100a')
const DAWN = new THREE.Color('#a8380c')
const DAY = new THREE.Color('#f7b52c')
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = v => Math.min(1, Math.max(0, v))
const smooth = p => p * p * (3 - 2 * p)
const num = x => Math.round(x).toLocaleString('en-US')
const short = x => x < 1e5 ? num(x) : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(x)

// A slightly uneven disc whose flat face looks along z, as the dosa material expects.
function dosaGeometry () {
  const b = 0.07
  const side = Array.from({ length: 7 }, (_, i) => { const a = -PI / 2 + PI * i / 6; return new THREE.Vector2(0.95 - b + Math.cos(a) * b, Math.sin(a) * T * 0.5) })
  const g = new THREE.LatheGeometry([new THREE.Vector2(0.001, -T / 2), ...side, new THREE.Vector2(0.001, T / 2)], 72)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i))
    const k = 1 + 0.02 * Math.sin(a * 3) + 0.012 * Math.sin(a * 7 + 1)
    p.setX(i, p.getX(i) * k)
    p.setZ(i, p.getZ(i) * k)
  }
  g.computeVertexNormals()
  return g.rotateX(PI / 2)
}

function kitchen (canvas, most) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  scene.background = NIGHT.clone()
  scene.fog = new THREE.Fog(scene.background, 40, 90)
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = 0.32
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 400)
  const key = new THREE.DirectionalLight(0xffe2b4, 3.1)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 })
  key.shadow.radius = 5
  key.shadow.normalBias = 0.04
  const rim = new THREE.DirectionalLight(0xff8a2a, 2.6)
  scene.add(key, key.target, rim, rim.target)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: 0x2a170d, roughness: 0.75 }))
  floor.rotation.x = -PI / 2
  floor.position.y = -0.12
  floor.receiveShadow = true
  scene.add(floor)
  const plates = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.14, 1.02, 0.12, 72), new THREE.MeshPhysicalMaterial({ color: 0x0d0705, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15 }), 8)
  plates.position.y = -0.06
  plates.castShadow = plates.receiveShadow = true
  plates.frustumCulled = false
  const skin = dosaMaterial(1.1)
  const dosas = new THREE.InstancedMesh(dosaGeometry(), skin, most)
  dosas.castShadow = dosas.receiveShadow = true
  dosas.frustumCulled = false
  scene.add(plates, dosas)

  const puff = document.createElement('canvas')
  puff.width = 256; puff.height = 128
  const g = puff.getContext('2d')
  for (const [x, y, r] of [[70, 82, 42], [112, 62, 54], [160, 70, 48], [196, 86, 36], [128, 88, 40]]) {
    const fade = g.createRadialGradient(x, y, 0, x, y, r)
    fade.addColorStop(0, 'rgba(255,255,255,.75)')
    fade.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = fade
    g.fillRect(0, 0, 256, 128)
  }
  const map = new THREE.CanvasTexture(puff)
  const clouds = Array.from({ length: 11 }, (_, i) => {
    const c = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, color: 0xfff4da }))
    c.scale.set(8 + i % 4 * 3, 4 + i % 4 * 1.5, 1)
    c.visible = false
    scene.add(c)
    return c
  })

  const o = new THREE.Object3D()
  let used = 0
  return {
    camera, scene, skin, key, floor, plates,
    begin () { used = 0 },
    // Clouds stand still in the air, so they rush past while you climb.
    sky (x, y, now, amount) {
      clouds.forEach((c, i) => {
        c.visible = amount > 0.01
        const high = i * 5.3 - y * 0.35
        c.position.set(x + ((i * 7.7 + now * 0.35) % 34) - 17, y + ((high % 34) + 34) % 34 - 17, i % 3 ? -9 - i : 3.5)
        c.material.opacity = amount * (i % 3 ? 0.85 : 0.5)
      })
    },
    // Neighbours differ a little in turn, size and place, always the same way for the same dosa.
    put (x, y, i, thick = 1, wide = 1) {
      if (used >= most) return
      const r = k => { const v = Math.sin(i * 12.9898 + x * 4.1 + k * 78.233) * 43758.5453; return v - Math.floor(v) }
      o.position.set(x + (r(1) - 0.5) * 0.09, y, (r(2) - 0.5) * 0.09)
      o.rotation.set(-PI / 2, 0, r(3) * PI * 2)
      const s = (0.95 + r(4) * 0.08) * wide
      o.scale.set(s, s, thick)
      o.updateMatrix()
      dosas.setMatrixAt(used++, o.matrix)
    },
    setPlates (xs) {
      xs.forEach((x, i) => plates.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 0)))
      plates.count = xs.length
      plates.instanceMatrix.needsUpdate = true
    },
    light (x, y) {
      key.position.set(x - 9, y + 15, 16)
      key.target.position.set(x, y, 0)
      rim.position.set(x + 9, y + 7, -12)
      rim.target.position.set(x, y, 0)
    },
    size (w, height) {
      const ratio = Math.min(devicePixelRatio || 1, 2)
      if (canvas.width === Math.round(w * ratio) && canvas.height === Math.round(height * ratio)) return
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, height, false)
      camera.aspect = w / height
      camera.updateProjectionMatrix()
    },
    draw () {
      dosas.count = used
      dosas.instanceMatrix.needsUpdate = true
      renderer.render(scene, camera)
    }
  }
}

// Shared by both scenes: builds the 3D only when first seen, and draws only while it is on screen and moving.
function stageFor (el, most, paint) {
  const canvas = h('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const tags = h('div', 'tags')
  tags.setAttribute('aria-hidden', 'true')
  el.append(canvas, tags)
  const s = { room: null, tags, t0: -1, seen: false, looping: false, until: 0, mouse: { x: 0, sx: 0 }, ready: () => true }
  const loop = () => {
    const now = performance.now() / 1000
    const [w, height] = [canvas.clientWidth, canvas.clientHeight]
    if (!s.seen || !w || !height || !s.ready()) { s.looping = false; return }
    s.room.size(w, height)
    s.mouse.sx += (s.mouse.x - s.mouse.sx) * 0.08
    // The first picture prepares everything, so the show itself starts smoothly.
    if (!s.warm) { paint(s, now, w, height); s.room.draw(); s.warm = true; s.t0 = -1; requestAnimationFrame(loop); return }
    const busy = paint(s, now, w, height)
    s.room.draw()
    if (busy || now < s.until || Math.abs(s.mouse.x - s.mouse.sx) > 0.004) requestAnimationFrame(loop)
    else s.looping = false
  }
  s.wake = (seconds = 0.1) => {
    s.until = Math.max(s.until, performance.now() / 1000 + seconds)
    if (s.looping || !s.seen) return
    s.looping = true
    requestAnimationFrame(loop)
  }
  s.replay = () => { s.t0 = -1; s.wake() }
  new IntersectionObserver(([e]) => {
    s.seen = e.isIntersecting
    if (!s.seen) return
    try { s.room ||= kitchen(canvas, most) } catch { s.seen = false; el.hidden = true; return }
    s.wake()
  }, { threshold: 0.3 }).observe(el)
  new ResizeObserver(() => s.wake()).observe(el)
  if (!calm) el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); s.mouse.x = (e.clientX - r.left) / r.width * 2 - 1; s.wake() })
  el.addEventListener('pointerleave', () => { s.mouse.x = 0; s.wake() })
  return s
}

const point = new THREE.Vector3()
function pin (tag, camera, x, y, w, height, show) {
  point.set(x, y, 0).project(camera)
  const [px, py] = [(point.x + 1) / 2 * w, (1 - point.y) / 2 * height]
  tag.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`
  tag.style.opacity = show && px > 0 && px < w && py > 0 && py < height ? 1 : 0
}

const again = (label, run) => { const b = h('button', 'again', label); b.type = 'button'; b.onclick = run; return b }

// One stack per measured run. Every height is exactly in proportion to the count.
export function createStacks () {
  const el = h('div', 'stacks')
  const note = h('p')
  let data = null
  let mark = ''
  const s = stageFor(el, 420, (s, now, w, height) => {
    const { room } = s
    const { list, unit, slow } = data
    if (s.t0 < 0) s.t0 = now
    const t = calm ? 99 : now - s.t0
    const shown = w < 520 ? list.slice(-4) : list
    const top = Math.max(...shown.map(p => p.value / unit)) * T || T
    const xs = shown.map((_, i) => (i - (shown.length - 1) / 2) * GAP)
    room.setPlates(xs)
    room.skin.uniforms.uCook.value = slow ? 1.36 : 1
    room.skin.uniforms.uEmber.value = 0.3
    room.skin.uniforms.uTime.value = now
    room.begin()
    let landedTop = 0
    let end = 0
    shown.forEach((p, s2) => {
      const tall = p.value / unit
      const count = Math.ceil(tall)
      const begin = 0.35 + s2 * 0.2
      const span = 0.35 + 1.7 * tall * T / top
      let landed = 0
      for (let i = 0; i < count; i++) {
        const lands = begin + span * ((i + 1) / count) ** 0.8
        const fall = clamp((t - lands + 0.42) / 0.42)
        if (!fall) continue
        const thick = Math.min(1, tall - i)
        const since = t - lands
        const squash = since > 0 && since < 0.4 ? 0.3 * Math.exp(-since * 12) * Math.cos(since * 26) : 0
        room.put(xs[s2], (i + thick / 2) * T + (1 - fall * fall) * 7, i, thick * (1 - squash), 1 + squash * 0.25)
        if (since >= 0) landed = i + thick
      }
      landedTop = Math.max(landedTop, landed * T)
      end = Math.max(end, begin + span)
      p.landed = tall ? landed / tall : t > begin ? 1 : 0
    })
    // Starts close to the counter and pulls back as the stacks grow.
    const p = smooth(clamp(t / (end + 0.4)))
    const tan = Math.tan(room.camera.fov * PI / 360)
    const fit = Math.max((top + 3.4) / (2 * tan), (shown.length * GAP + 0.7) / (2 * tan * room.camera.aspect))
    const d = fit * (0.72 + 0.28 * p) + 1
    const cx = (1 - p) * xs[0] * 0.45
    const spare = 2 * fit * tan - top
    const cy = Math.min(top / 2 + 0.1, 2.2 + top) * p + (1 - p) * 1.4 + (spare > 6 ? 0.5 : 0)
    const turn = s.mouse.sx * 0.22 + (1 - p) * -0.35
    room.camera.position.set(cx + Math.sin(turn) * d, cy + d * 0.17, Math.cos(turn) * d)
    room.camera.lookAt(cx, cy, 0)
    room.camera.updateMatrixWorld()
    room.light(0, top * 0.4)
    while (s.tags.children.length < shown.length * 2) s.tags.append(h('span', s.tags.children.length % 2 ? 'under' : 'over'))
    ;[...s.tags.children].forEach((tag, i) => {
      const q = shown[i >> 1]
      if (!q) { tag.style.opacity = 0; return }
      const text = i % 2 ? `n = ${short(q.n)}` : short(q.value * q.landed)
      if (tag.textContent !== text) tag.textContent = text
      pin(tag, room.camera, xs[i >> 1], i % 2 ? -0.1 : q.landed * q.value / unit * T, w, height, i % 2 || q.landed)
    })
    return t < end + 0.9
  })
  s.ready = () => !!data
  el.append(h('div', 'stacks-foot', note, again('Stack again', s.replay)))
  return {
    el,
    show (points, of, one, many, doubling, slow) {
      const next = JSON.stringify([points.map(p => [p.n, of(p)]), slow])
      if (next === mark) return
      mark = next
      const list = points.map(p => ({ n: p.n, value: of(p), landed: 0 }))
      const most = Math.max(...list.map(p => p.value))
      let unit = 1
      for (let k = 1; most / unit > 42; k *= 10) for (const m of [1, 2, 5]) if (most / unit > 42) unit = m * k
      data = { list, unit, slow }
      note.replaceChildren(most
        ? `Each stack is one real run of your code. One dosa is ${num(unit)} ${unit === 1 ? one : many}. ${doubling ? 'Each stack got twice the input of the one before it.' : 'Each stack got a bigger input than the one before it.'}`
        : 'Empty plates: your code kept nothing extra, however big the input got.')
      s.replay()
    }
  }
}

// The same 16 items under each Big O, one dosa per step, and a ride to the top of the tallest stack.
const RIDE = [['1', 1], ['log n', 4], ['n', 16], ['n log n', 64], ['n²', 256], ['n³', 4096], ['2ⁿ', 65536]]
const MARKS = [[0, 'Everything starts on the kitchen counter.'], [0.7, 'O(n²) ends here, about as high as a table.'], [3, 'Higher than your ceiling. Two stacks are left.'], [12.2, 'O(n³) ends here, as high as a four-storey building.'], [16, 'Only O(2ⁿ) is still going.'], [72.5, 'You just passed the Qutub Minar, 72.5 metres.'], [190, 'The top of O(2ⁿ): over two and a half Qutub Minars. For just 16 items.']]
export function createRide () {
  const el = h('div', 'stacks ride')
  const [high, tell] = [h('b'), h('span')]
  const hud = h('p', 'hud', high, tell)
  let riding = false
  const s = stageFor(el, 1100, (s, now, w, height) => {
    const { room } = s
    if (s.t0 < 0) s.t0 = now
    const t = now - s.t0
    const xs = RIDE.map((_, i) => (i - 3) * GAP)
    const peak = RIDE[6][1] * T
    const p = riding ? calm ? 1 : clamp((t - 0.3) / 11) : 0
    const e = 0.5 - Math.cos(p * PI) / 2
    const y = peak ** e - 1 + e
    const tan = Math.tan(room.camera.fov * PI / 360)
    const wide = (7 * GAP + 0.7) / (2 * tan * room.camera.aspect)
    const near = smooth(clamp((e - 0.62) / 0.38))
    const d = Math.max(wide, 26) * (1 - near) + 21 * near
    const cx = (xs[6] - d * tan * room.camera.aspect * 0.5) * near
    const base = Math.max(3.1, d * tan * 0.8)
    const cy = Math.max(base, y - near * 1.6)
    const turn = s.mouse.sx * 0.2
    room.camera.position.set(cx + Math.sin(turn) * d, cy + d * 0.14, Math.cos(turn) * d)
    room.camera.lookAt(cx, cy, 0)
    room.camera.updateMatrixWorld()
    room.light(cx, cy)
    // Out of the dark kitchen and into daylight.
    const dawn = clamp((e - 0.52) / 0.4) * 2
    if (dawn < 1) room.scene.background.lerpColors(NIGHT, DAWN, dawn)
    else room.scene.background.lerpColors(DAWN, DAY, dawn - 1)
    room.scene.fog.color.copy(room.scene.background)
    room.scene.environmentIntensity = 0.32 + 0.12 * near
    room.key.intensity = 3.1 - 0.9 * near
    room.sky(cx, cy, now, smooth(clamp((e - 0.68) / 0.25)))
    room.floor.visible = room.plates.visible = cy < 40
    room.setPlates(xs)
    room.begin()
    const from = Math.max(0, Math.floor(cy / T) - 78)
    RIDE.forEach(([, n], i) => { for (let k = from; k < Math.min(n, from + 156); k++) room.put(xs[i], (k + 0.5) * T, k) })
    while (s.tags.children.length < 14) s.tags.append(h('span', s.tags.children.length % 2 ? 'under' : 'over'))
    ;[...s.tags.children].forEach((tag, i) => {
      const [o, n] = RIDE[i >> 1]
      const text = i % 2 ? `O(${o})` : num(n)
      if (tag.textContent !== text) tag.textContent = text
      pin(tag, room.camera, xs[i >> 1], i % 2 ? -0.1 : n * T, w, height, true)
    })
    const metres = Math.min(RIDE[6][1], riding ? (p === 1 ? peak : y) / T : 0) * 0.003
    high.textContent = riding ? `${metres < 10 ? metres.toFixed(1) : Math.round(metres)} m` : '16 items'
    const word = riding ? MARKS.filter(([m]) => metres >= m).at(-1)[1] : 'Seven ways to do the same job.'
    if (tell.textContent !== word) tell.textContent = word
    const label = riding && p === 1 ? 'Ride again' : 'Ride to the top'
    if (go.textContent !== label) go.textContent = label
    return riding && (p < 1 || (!calm && t < 40))
  })
  const go = again('Ride to the top', () => { riding = true; s.replay(); el.scrollIntoView({ block: 'nearest' }) })
  el.append(hud, h('div', 'stacks-foot', h('p', '', 'The same 16 items each time. One dosa is one step, and a real dosa is about 3 mm thick.'), go))
  return el
}
