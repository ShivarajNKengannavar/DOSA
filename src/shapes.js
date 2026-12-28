import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2 } from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const { PI } = Math

// Turns a centre line into a solid stroke.
function ribbon (points, width) {
  const left = []
  const right = []
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)]
    const b = points[Math.min(points.length - 1, i + 1)]
    const n = new Vector2(a.y - b.y, b.x - a.x).normalize().multiplyScalar(width / 2)
    left.push(new Vector2(p.x + n.x, p.y + n.y))
    right.push(new Vector2(p.x - n.x, p.y - n.y))
  })
  return new Shape([...right, ...left.reverse()])
}

function arc (cx, cy, rx, ry, from, to, steps = 48) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (to - from) * i / steps
    return new Vector2(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry)
  })
}

function solid (shapes, depth = 0.72, bevel = 0.13) {
  const geometry = new ExtrudeGeometry(shapes, {
    depth, curveSegments: 72, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 8
  })
  geometry.translate(0, 0, -depth / 2)
  return toCreasedNormals(geometry, 0.6)
}

function ringShape (inner) {
  const shape = new Shape()
  shape.absarc(0, 0, 1.5, 0, PI * 2, false)
  shape.holes.push(new Path().absarc(0, 0, inner, 0, PI * 2, true))
  return shape
}

export const FRONT = 0.49
export const PAN_INNER = 1.2

export function ring () {
  const geometry = solid(ringShape(0.68))
  const wide = solid(ringShape(PAN_INNER))
  geometry.morphAttributes.position = [wide.attributes.position]
  geometry.morphAttributes.normal = [wide.attributes.normal]
  return geometry
}

// The pan that grows into Big O, built as one smooth band. Both sizes share their points.
export function growingRing ({ x, y, stroke }) {
  const bevel = 0.13
  const corner = (cx, cz, from) => arc(cx, cz, 1, 1, from, from + PI / 2, 8).map(p => [cx, cz, p.x - cx, p.y - cz])
  const face = (from, to, z) => Array.from({ length: 5 }, (_, i) => [from + (to - from) * (i + 1) / 6, z, 0, Math.sign(z)])
  const profile = [...corner(1, 1, 0), ...face(1, 0, 1), ...corner(0, 1, PI / 2), ...corner(0, 0, PI), ...face(0, 1, -1), ...corner(1, 0, -PI / 2)]
  const AROUND = 192
  const band = (rx, ry, width) => {
    const position = []
    const normal = []
    for (let i = 0; i <= AROUND; i++) {
      const a = i / AROUND * PI * 2
      const len = Math.hypot(Math.cos(a) * ry, Math.sin(a) * rx)
      const [nx, ny] = [Math.cos(a) * ry / len, Math.sin(a) * rx / len]
      for (const [u, v, du, dv] of profile) {
        const flat = du === 0
        const inward = width - bevel - u * (width - 2 * bevel) - du * bevel
        const z = flat ? v * FRONT : (v ? 1 : -1) * (FRONT - bevel) + dv * bevel
        position.push(Math.cos(a) * rx - nx * inward, Math.sin(a) * ry - ny * inward, z)
        normal.push(nx * du, ny * du, dv)
      }
    }
    return [new Float32BufferAttribute(position, 3), new Float32BufferAttribute(normal, 3)]
  }
  const geometry = new BufferGeometry()
  const [position, normal] = band(1.5, 1.5, 1.5 - PAN_INNER)
  const [tall, tallNormal] = band(x, y, stroke)
  geometry.setAttribute('position', position)
  geometry.setAttribute('normal', normal)
  geometry.morphAttributes.position = [tall]
  geometry.morphAttributes.normal = [tallNormal]
  const n = profile.length
  const index = []
  for (let i = 0; i < AROUND; i++) {
    for (let j = 0; j < n; j++) {
      const [p, q, r, t] = [i * n + j, i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n]
      index.push(p, r, q, r, t, q)
    }
  }
  geometry.setIndex(index)
  return geometry
}

// The round face inside that pan, for the dosa and the plate under it. Its pattern stretches along.
export function growingFill ({ x, y, stroke }) {
  const AROUND = 160
  const RINGS = 20
  const disc = (rx, ry) => {
    const position = []
    for (let i = 0; i <= AROUND; i++) for (let j = 0; j <= RINGS; j++) position.push(Math.cos(i / AROUND * PI * 2) * rx * j / RINGS, Math.sin(i / AROUND * PI * 2) * ry * j / RINGS, 0)
    return new Float32BufferAttribute(position, 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', disc(PAN_INNER, PAN_INNER))
  geometry.setAttribute('normal', new Float32BufferAttribute(Array.from({ length: (AROUND + 1) * (RINGS + 1) }, () => [0, 0, 1]).flat(), 3))
  geometry.morphAttributes.position = [disc(x - stroke, y - stroke)]
  const index = []
  for (let i = 0; i < AROUND; i++) {
    for (let j = 0; j < RINGS; j++) {
      const [p, q] = [i * (RINGS + 1) + j, (i + 1) * (RINGS + 1) + j]
      index.push(p, p + 1, q, q, p + 1, q + 1)
    }
  }
  geometry.setIndex(index)
  return geometry
}

export function letterD () {
  const shape = new Shape()
  shape.moveTo(-1.15, -1.5)
  shape.lineTo(-0.1, -1.5)
  shape.absarc(-0.1, 0, 1.5, -PI / 2, PI / 2, false)
  shape.lineTo(-1.15, 1.5)
  shape.closePath()
  const hole = new Path()
  hole.moveTo(-0.36, -0.72)
  hole.lineTo(-0.36, 0.72)
  hole.lineTo(-0.1, 0.72)
  hole.absarc(-0.1, 0, 0.72, PI / 2, -PI / 2, true)
  hole.closePath()
  shape.holes.push(hole)
  return solid(shape)
}

export function letterS () {
  const top = arc(0, 0.555, 0.65, 0.555, 0.3, PI * 1.5)
  const bottom = arc(0, -0.555, 0.65, 0.555, PI / 2, -PI + 0.3)
  return solid(ribbon([...top, ...bottom.slice(1)], 0.78))
}

export function letterA () {
  const shape = new Shape([
    [-1.45, -1.5], [-0.66, -1.5], [-0.46, -0.88], [0.46, -0.88], [0.66, -1.5], [1.45, -1.5], [0.46, 1.5], [-0.46, 1.5]
  ].map(p => new Vector2(...p)))
  shape.holes.push(new Path([[-0.27, -0.28], [0, 0.6], [0.27, -0.28]].map(p => new Vector2(...p))))
  return solid(shape)
}

// Drawn with its base at y = 0, like the shapes below.
export function letterN () {
  const shape = new Shape()
  shape.moveTo(-1, 0)
  shape.lineTo(-0.28, 0)
  shape.lineTo(-0.28, 1.08)
  shape.absarc(0, 1.08, 0.28, PI, 0, true)
  shape.lineTo(0.28, 0)
  shape.lineTo(1, 0)
  shape.lineTo(1, 1.1)
  shape.absarc(0.1, 1.1, 0.9, 0, PI / 2, false)
  shape.lineTo(-1, 2)
  shape.closePath()
  return solid(shape)
}

export function two () {
  const hook = [...arc(0, 0.98, 0.36, 0.34, PI * 0.93, -0.55, 32), new Vector2(-0.3, 0.2)]
  const base = new Shape([[-0.56, 0], [0.56, 0], [0.56, 0.34], [-0.56, 0.34]].map(p => new Vector2(...p)))
  return solid([ribbon(hook, 0.36), base], 0.4, 0.07)
}

export function paren (side) {
  const curve = side < 0 ? arc(0.95, 1.7, 1.25, 1.85, PI * 0.72, PI * 1.28) : arc(-0.95, 1.7, 1.25, 1.85, -PI * 0.28, PI * 0.28)
  return solid(ribbon(curve, 0.52), 0.5, 0.1)
}

// Extra glyphs for the live notation on the coding page. Same rule: base at y = 0.
const box = (x0, y0, x1, y1) => new Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => new Vector2(...p)))
const plainRound = () => {
  const shape = new Shape()
  shape.absarc(0, 1, 1, 0, PI * 2, false)
  shape.holes.push(new Path().absarc(0, 1, 0.36, 0, PI * 2, true))
  return shape
}

export const letterL = () => solid(box(-0.36, 0, 0.36, 3))
export const letterRound = () => solid(plainRound())
export const letterG = () => solid([plainRound(), ribbon([new Vector2(0.68, 2), new Vector2(0.68, 0.1), ...arc(0, 0.05, 0.68, 0.68, 0, -PI * 0.8, 32)], 0.64)])
export const one = () => solid(new Shape([[-0.1, 0], [0.62, 0], [0.62, 3], [0.02, 3], [-0.72, 2.45], [-0.72, 1.75], [-0.1, 2.1]].map(p => new Vector2(...p))))
export const three = () => solid(ribbon([...arc(0, 1.0, 0.36, 0.31, PI * 0.85, -PI / 2, 28), ...arc(0, 0.37, 0.4, 0.32, PI / 2, -PI * 0.85, 28).slice(1)], 0.34), 0.4, 0.07)
export const question = () => solid([ribbon([...arc(0, 2.05, 0.66, 0.62, PI * 0.95, -PI * 0.3, 36), new Vector2(0, 1.2), new Vector2(0, 0.86)], 0.62), box(-0.33, 0, 0.33, 0.56)])
