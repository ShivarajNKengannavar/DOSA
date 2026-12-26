// The two versions of the loop shown in the intro, counting every value they look at.
export function countSlow (nums) {
  let checks = 0
  const seen = new Set()
  for (const x of nums) {
    for (const y of [...seen]) {
      checks++
      if (y === x) return checks
    }
    seen.add(x)
  }
  return checks
}

export function countFast (nums) {
  let checks = 0
  const seen = new Set()
  for (const x of nums) {
    checks++
    if (seen.has(x)) return checks
    seen.add(x)
  }
  return checks
}

export const unique = n => Array.from({ length: n }, (_, i) => i)
