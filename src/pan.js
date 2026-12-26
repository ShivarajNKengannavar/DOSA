import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ring } from './shapes.js'
import { dosaMaterial, RINGS } from './dosa.js'

// The O from the intro, cooking whatever the learner writes. `cook` is 0 raw, 1 golden, 2 burnt.
export function createPan (canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
  const scene = new THREE.Scene()
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = 0.5
  const camera = new THREE.PerspectiveCamera(26, canvas.clientWidth / canvas.clientHeight, 0.1, 50)
  camera.position.set(-1.3, 1, 7.4)
  camera.lookAt(0, 0, 0)
  const key = new THREE.DirectionalLight(0xfff0d8, 3)
  key.position.set(-5, 8, 8)
  scene.add(key)
  const pan = new THREE.Mesh(ring(), new THREE.MeshPhysicalMaterial({ color: 0x0d0705, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12 }))
  pan.morphTargetInfluences[0] = 1
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 0.2, 80), new THREE.MeshStandardMaterial({ color: 0x2a211e, roughness: 0.42, metalness: 0.75 }))
  plate.rotation.x = Math.PI / 2
  plate.position.z = -0.1
  const material = dosaMaterial(1.13)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 96), material)
  disc.position.z = 0.06
  scene.add(pan, plate, disc)

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const u = material.uniforms
  let from = 0
  let to = 0
  let began = 0
  let running = false
  u.uCook.value = 0
  function draw (now) {
    const p = calm ? 1 : Math.min(1, (now - began) / 900)
    u.uCook.value = from + (to - from) * p * p * (3 - 2 * p)
    u.uTime.value = now / 1000
    u.uTurns.value = RINGS + 1
    const toss = to === 1 && from !== 1 ? Math.sin(p * Math.PI) : 0
    disc.position.z = 0.06 + toss * 1.1
    disc.rotation.x = toss ? p * Math.PI * 2 : 0
    pan.rotation.z = to === 2 ? Math.sin(p * 40) * 0.05 * (1 - p) : 0
    renderer.render(scene, camera)
    if (p < 1) requestAnimationFrame(draw)
    else running = false
  }
  function cook (value) {
    if (value === to && began) return
    from = u.uCook.value
    to = value
    began = performance.now()
    if (!running) { running = true; requestAnimationFrame(draw) }
  }
  return { cook }
}
