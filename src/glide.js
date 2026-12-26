const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

// Reads every list on the stage: where each value sits and where each pointer stands.
function look (stage) {
  const lists = new Map()
  for (const row of stage.querySelectorAll('.var')) {
    const cells = [...row.querySelectorAll('.cell.one')]
    if (!cells.length) continue
    lists.set(row.querySelector('.name b').textContent, cells.map(el => ({ el, text: el.textContent, box: el.getBoundingClientRect(), label: el.nextElementSibling, here: el.classList.contains('here') })))
  }
  return lists
}

// Call before redrawing; the returned function then moves values that really changed places.
// A value only glides when its old and its new spot both changed, so nothing seems to move that didn't.
export function glide (stage, ms) {
  if (calm || !stage.animate) return null
  const before = look(stage)
  return () => {
    const zoom = Number(stage.firstElementChild?.style.zoom) || 1
    const timing = { duration: ms, easing: 'cubic-bezier(.3, .9, .3, 1)' }
    for (const [name, now] of look(stage)) {
      const old = before.get(name)
      if (!old) continue
      const free = new Set(old.keys())
      for (const [i, q] of now.entries()) if (old[i]?.text === q.text) free.delete(i)
      for (const [i, q] of now.entries()) {
        const was = old[i]
        if (was?.text !== q.text) {
          const from = [...free].filter(k => old[k].text === q.text).sort((a, b) => Math.abs(a - i) - Math.abs(b - i))[0]
          if (from !== undefined) {
            free.delete(from)
            const dx = (old[from].box.left - q.box.left) / zoom
            const dy = (old[from].box.top - q.box.top) / zoom
            const lift = (dx < 0 ? -0.42 : 0.42) * q.box.height / zoom
            q.el.style.zIndex = dx < 0 ? 2 : 1
            q.el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: `translate(${dx / 2}px, ${dy / 2 + lift}px) scale(1.06)`, offset: 0.45 }, { transform: 'none' }], timing)
          }
        }
        if (!q.here) continue
        const names = q.label.textContent.split(' ')
        const spot = old.find(p => p.here && p.label.textContent.split(' ').some(n => names.includes(n)))
        if (!spot || spot === was) continue
        q.label.animate([{ transform: `translateX(${(spot.box.left - q.box.left) / zoom}px)` }, { transform: 'none' }], timing)
        if (!was?.here) q.el.animate([{ backgroundColor: '#f6ead2', color: '#1a100c' }, {}], { duration: ms * 0.7 })
      }
    }
  }
}
