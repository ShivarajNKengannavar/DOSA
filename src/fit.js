const SHAPES = [
  ['1', () => 0], ['log n', Math.log2], ['n', n => n], ['n log n', n => n * Math.log2(n)], ['n²', n => n * n], ['n³', n => n ** 3]
]

// Least squares on relative error, so small and large inputs count equally.
function miss (points, f) {
  let sw = 0; let sx = 0; let sy = 0; let sxx = 0; let sxy = 0
  for (const [n, y] of points) {
    const w = 1 / y ** 2
    const x = f(n)
    sw += w; sx += w * x; sy += w * y; sxx += w * x * x; sxy += w * x * y
  }
  const det = sw * sxx - sx * sx
  let a = det > 1e-12 * sw * sxx ? (sw * sxy - sx * sy) / det : 0
  if (a < 0) a = 0
  const b = (sy - a * sx) / sw
  return Math.sqrt(points.reduce((s, [n, y]) => s + ((a * f(n) + b - y) / y) ** 2, 0) / points.length)
}

// The simplest shape that explains the measurements about as well as the best one.
export function fit (raw, dense = false) {
  const points = raw.map(([n, y]) => [n, y + 1])
  const tail = points.slice(-4)
  if (tail.every(p => p[1] === tail[0][1])) return '1'
  const shapes = [...SHAPES]
  if (dense) {
    const last = points.slice(-5)
    const base = Math.exp((Math.log(last.at(-1)[1]) - Math.log(last[0][1])) / (last.at(-1)[0] - last[0][0]))
    if (base > 1.25) shapes.push(['2ⁿ', n => base ** n])
  }
  const scored = shapes.map(([name, f]) => ({ name, error: miss(points, f) }))
  const best = Math.min(...scored.map(s => s.error))
  if (best > 0.25) return null
  return scored.find(s => s.error <= Math.max(0.03, best * 1.3)).name
}
