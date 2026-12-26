// Every frame is a pure function of time, so render(t) can be scrubbed, replayed or exported.
// Open index.html?t=5.4 to freeze the intro at 5.4 seconds.
(() => {
  const canvas = document.getElementById('stage')
  const control = document.getElementById('control')
  const ctx = canvas.getContext('2d')

  const END = 12.4
  const INK = '#1D1411'
  const CREAM = '#FFF3DA'
  const YELLOW = '#F7B52C'
  const RED = '#D8341F'
  const GREEN = '#2F9E62'
  const SANS = '"Avenir Next", "Segoe UI", system-ui, sans-serif'
  const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'
  const TAU = Math.PI * 2
  const RINGS = 5
  const PAN_R = 300
  const DOSA_R = 255
  const SLOT = { D: -459, O: -139, S: 148, A: 430 }

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
  const mix = (a, b, p) => a + (b - a) * p
  const span = (t, a, b) => clamp((t - a) / (b - a))
  const inOut = p => p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2
  const out = p => 1 - (1 - p) ** 3
  const back = p => p === 0 ? 0 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2
  const noise = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
  const mixColor = (a, b, p) => {
    const n = [a, b].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)))
    return '#' + n[0].map((v, i) => Math.round(mix(v, n[1][i], p)).toString(16).padStart(2, '0')).join('')
  }

  function layout () {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const wide = w > h
    const stage = wide ? { w: 1800, h: 1000 } : { w: 1000, h: 1600 }
    return {
      w, h, stage,
      scale: Math.min(w / stage.w, h / stage.h),
      word: wide ? { x: 900, y: 500, s: 1 } : { x: 500, y: 760, s: 0.78 },
      pan: wide ? { x: 540, y: 500 } : { x: 500, y: 560 },
      card: wide ? { x: 960, y: 255 } : { x: 130, y: 985 }
    }
  }

  function eye (x, y, look, open) {
    ctx.fillStyle = CREAM
    ctx.strokeStyle = CREAM
    if (open < 0.15) {
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(x, y - 6, 18, 0.5, Math.PI - 0.5)
      ctx.stroke()
      ctx.lineCap = 'butt'
      return
    }
    ctx.beginPath()
    ctx.ellipse(x, y, 25, 25 * open, 0, 0, TAU)
    ctx.fill()
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.ellipse(x + look.x * 10, y + look.y * 10 * open, 12, 12 * open, 0, 0, TAU)
    ctx.fill()
  }

  const shapes = {
    D () {
      ctx.lineWidth = 80
      ctx.beginPath()
      ctx.moveTo(-75, -110)
      ctx.lineTo(-10, -110)
      ctx.arc(-10, 0, 110, -Math.PI / 2, Math.PI / 2)
      ctx.lineTo(-75, 110)
      ctx.closePath()
      ctx.stroke()
      return { x: 55, y: -89 }
    },
    S () {
      ctx.save()
      ctx.scale(1.14, 1)
      ctx.lineWidth = 78
      ctx.beginPath()
      ctx.arc(0, -55.5, 55.5, -0.25, Math.PI / 2, true)
      ctx.arc(0, 55.5, 55.5, -Math.PI / 2, Math.PI - 0.25)
      ctx.stroke()
      ctx.restore()
      return { x: 0, y: -111 }
    },
    A () {
      ctx.save()
      ctx.beginPath()
      ctx.rect(-220, -150, 440, 300)
      ctx.clip()
      ctx.lineWidth = 80
      ctx.beginPath()
      ctx.moveTo(-122, 200)
      ctx.lineTo(0, -110)
      ctx.lineTo(122, 200)
      ctx.stroke()
      ctx.lineWidth = 52
      ctx.beginPath()
      ctx.moveTo(-70, 72)
      ctx.lineTo(70, 72)
      ctx.stroke()
      ctx.restore()
      return { x: 0, y: -98 }
    }
  }

  function letter (name, x, y, pose) {
    ctx.save()
    ctx.translate(x, y + 150)
    ctx.rotate(pose.tilt || 0)
    ctx.scale(2 - pose.squash, pose.squash)
    ctx.translate(0, -150)
    ctx.strokeStyle = INK
    ctx.lineJoin = 'miter'
    ctx.miterLimit = 10
    const at = shapes[name]()
    eye(at.x, at.y, pose.look, pose.open)
    ctx.restore()
  }

  function annulus (r, hole) {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TAU)
    if (hole > 0.5) ctx.arc(0, 0, hole, 0, TAU, true)
  }

  function spiral (turns, r) {
    ctx.beginPath()
    for (let i = 0; i <= turns * 60; i++) {
      const a = i / 60 * TAU
      const d = r * i / 60 / RINGS
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d)
    }
    ctx.stroke()
  }

  // cooked: 0 is wet batter, 1 is golden.
  function dosa (r, hole, cooked) {
    ctx.save()
    annulus(r, hole)
    ctx.fillStyle = mixColor('#FFF0CC', '#E59B35', cooked)
    ctx.fill()
    ctx.clip()
    ctx.lineCap = 'round'
    ctx.lineWidth = r * 0.055
    ctx.strokeStyle = mixColor('#EBD6A4', '#B9661F', cooked)
    spiral(RINGS, r)
    ctx.fillStyle = '#A85518'
    ctx.globalAlpha = cooked * 0.55
    for (let i = 0; i < 46; i++) {
      const a = noise(i) * TAU
      const d = Math.sqrt(noise(i + 90)) * r
      ctx.beginPath()
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.012 + noise(i + 200) * 0.024), 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = cooked
    ctx.strokeStyle = '#A85518'
    ctx.lineWidth = r * 0.07
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TAU)
    ctx.stroke()
    ctx.restore()
  }

  function smoke (t, x, y) {
    const amount = span(t, 4.2, 5) * (1 - span(t, 6.3, 6.9))
    if (!amount) return
    for (let i = 0; i < 16; i++) {
      const life = (t * 0.6 + noise(i)) % 1
      ctx.globalAlpha = amount * Math.sin(life * Math.PI) * 0.5
      ctx.fillStyle = '#4A342D'
      ctx.beginPath()
      ctx.arc(x + (noise(i + 40) - 0.5) * 110 + Math.sin(life * 6 + i) * 26, y - life * 400, 18 + life * 54, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  function text (value, x, y, font, color, align = 'left') {
    ctx.font = font
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(value, x, y)
  }

  // The state shown is what this loop really produces: `ring + 1` never changes ring.
  function program (t) {
    if (t < 6.9) {
      const p = span(t, 3.4, 5.2)
      const steps = Math.floor(1000 * p ** 3) + (p > 0 ? 1 : 0)
      return { ring: 1, steps: Math.min(steps, 1000), turns: out(span(t, 3.4, 3.8)), running: p > 0 && p < 1, failed: t >= 5.2 && t < 6.75 }
    }
    const turns = RINGS * span(t, 7, 8.3)
    const steps = Math.min(RINGS, Math.floor(turns) + 1)
    return { ring: turns >= RINGS ? RINGS + 1 : steps, steps, turns, running: turns < RINGS, passed: turns >= RINGS }
  }

  function card (t, at, state) {
    const show = back(span(t, 2.9, 3.4)) * (1 - inOut(span(t, 9, 9.5)))
    if (show <= 0) return
    ctx.save()
    ctx.translate(at.x + 370, at.y + 245)
    ctx.scale(show, show)
    ctx.translate(-370, -245)
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.roundRect(0, 0, 740, 490, 28)
    ctx.fill()

    const typed = t >= 6.35
    const lines = ['let ring = 1;', 'while (ring <= 5) {', '  spread(ring);', typed ? '  ring += 1;' : '  ring + 1;', '}']
    const font = `500 37px ${MONO}`
    ctx.font = font
    const ch = ctx.measureText('m').width
    const top = 76
    const gap = 57
    const active = state.running ? 1 + Math.floor(t * 9) % 3 : -1
    const editing = t >= 5.7 && t < 6.9
    lines.forEach((line, i) => {
      const y = top + i * gap
      if (i === active) {
        ctx.fillStyle = '#4B382E'
        ctx.fillRect(0, y - 40, 740, gap)
      }
      if (i === 3 && (state.failed || editing)) {
        ctx.fillStyle = typed ? '#1F6B43' : '#8E2416'
        ctx.fillRect(0, y - 40, 740, gap)
      }
      text(String(i + 1), 34, y, font, '#A08B7C')
      text(line, 92, y, font, CREAM)
    })
    if (editing && Math.floor(t * 5) % 2 === 0) {
      ctx.fillStyle = YELLOW
      ctx.fillRect(92 + ch * (typed ? 9 : 8), top + 3 * gap - 34, 5, 44)
    }

    ctx.fillStyle = '#4B382E'
    ctx.fillRect(34, 340, 672, 2)
    const label = `500 31px ${SANS}`
    const value = `600 38px ${MONO}`
    text('ring', 34, 392, label, '#CDB9A8')
    text(String(state.ring), 110, 394, value, CREAM)
    text('loops', 230, 392, label, '#CDB9A8')
    text(state.steps.toLocaleString('en-US'), 325, 394, value, state.failed ? '#FF8A70' : CREAM)
    if (state.failed) text('ring never changed, so the loop never ends', 34, 452, label, '#FF8A70')
    if (state.passed) text('Done. Every ring spread once.', 34, 452, label, '#7FDDA8')
    ctx.restore()
  }

  function background (t) {
    let c = mixColor(YELLOW, RED, span(t, 4.4, 5.2))
    c = mixColor(c, GREEN, inOut(span(t, 6.5, 7)))
    return mixColor(c, YELLOW, inOut(span(t, 9.1, 9.8)))
  }

  function letters (t, view) {
    const word = view.word
    const away = inOut(span(t, 2.5, 3.1)) * (1 - out(span(t, 9.3, 10)))
    const half = view.w / view.scale / 2 / word.s + 250
    ;['D', 'S', 'A'].forEach((name, i) => {
      const land = 0.45 + i * 0.22
      const fall = span(t, land - 0.4, land)
      if (!fall) return
      const y = mix(-view.h / view.scale / word.s, 0, fall ** 2)
      const since = t - land
      let squash = since > 0 ? 1 - 0.26 * Math.exp(-since * 7) * Math.cos(since * 22) : 1.12
      const bump = t - 10.15
      if (bump > 0) squash -= 0.16 * Math.exp(-bump * 7) * Math.cos(bump * 22)
      const x = mix(SLOT[name], name === 'D' ? -half : half + i * 80, away)
      // Eyes follow the O along its hop, then settle on the viewer.
      const o = opening(t)
      const dx = o.x - SLOT[name]
      const dy = o.y
      const len = Math.hypot(dx, dy) || 1
      const watching = t > 1.05 && t < 10.5
      const look = watching ? { x: dx / len, y: dy / len } : { x: 0, y: 0 }
      const blink = [1.02, 10.75, 11.6].some(b => Math.abs(t - b - i * 0.03) < 0.07)
      letter(name, x, y, { squash, look, open: blink ? 0 : 1, tilt: away * (name === 'D' ? -0.25 : 0.25) })
    })
  }

  // The O hops over the D and lands in the gap.
  function opening (t) {
    const p = span(t, 1.35, 2.15)
    const from = -1300
    return { x: mix(from, SLOT.O, p), y: p < 1 ? -430 * Math.sin(p * Math.PI) : 0, p }
  }

  function render (t) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const view = layout()
    const pw = Math.round(view.w * dpr)
    const ph = Math.round(view.h * dpr)
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = background(t)
    ctx.fillRect(0, 0, view.w, view.h)
    const shake = t > 5.2 ? 22 * Math.exp(-(t - 5.2) * 8) * Math.sin(t * 90) : 0
    ctx.translate((view.w - view.stage.w * view.scale) / 2 + shake * view.scale, (view.h - view.stage.h * view.scale) / 2)
    ctx.scale(view.scale, view.scale)

    const { word, pan } = view
    ctx.save()
    ctx.translate(word.x, word.y)
    ctx.scale(word.s, word.s)
    letters(t, view)
    ctx.restore()

    const state = program(t)
    const slot = { x: word.x + SLOT.O * word.s, y: word.y }

    // O, which grows into the tawa and later drops out of frame.
    const grow = inOut(span(t, 2.5, 3.1))
    const drop = span(t, 9.1, 9.6) ** 2
    if (t > 1.35 && drop < 1) {
      const o = opening(t)
      const x = mix(word.x + o.x * word.s, pan.x, grow)
      const y = mix(word.y + o.y * word.s, pan.y, grow) + drop * 1700
      const r = mix(150 * word.s, PAN_R, grow)
      const since = t - 2.15
      const squash = since > 0 ? 1 - 0.24 * Math.exp(-since * 7) * Math.cos(since * 22) : 1
      ctx.save()
      ctx.translate(x, y + r)
      ctx.scale(2 - squash, squash)
      ctx.translate(0, -r)
      const handle = back(span(t, 2.95, 3.3))
      if (handle > 0) {
        ctx.save()
        ctx.rotate(-2.4)
        ctx.fillStyle = '#6B4231'
        ctx.beginPath()
        ctx.roundRect(PAN_R - 20, -26, 180 * handle, 52, 26)
        ctx.fill()
        ctx.restore()
      }
      annulus(r, 70 * word.s * (1 - grow))
      ctx.fillStyle = INK
      ctx.fill()
      if (grow > 0.9) {
        ctx.strokeStyle = '#4B382E'
        ctx.lineWidth = 8
        ctx.beginPath()
        ctx.arc(0, 0, PAN_R - 22, 0, TAU)
        ctx.stroke()
      }
      if (grow < 0.3) {
        ctx.rotate((1 - o.p) * -TAU * 1.5)
        ctx.scale(word.s, word.s)
        eye(55, -95, { x: 0.6, y: 0.3 }, 1)
      }
      ctx.restore()
    }

    // Batter: stuck at the first ring until the code is fixed.
    if (t > 3.4 && t < 8.5) {
      const burn = t < 6.9 ? span(t, 3.9, 5.1) : 0
      const clear = t < 6.9 ? 1 - span(t, 6.55, 6.8) : 1
      ctx.save()
      ctx.translate(pan.x, pan.y)
      ctx.scale(clear, clear)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = DOSA_R / RINGS * 1.25
      ctx.strokeStyle = burn < 0.5 ? mixColor('#FFF0CC', '#B9661F', burn * 2) : mixColor('#B9661F', '#5A2A1C', burn * 2 - 1)
      if (state.turns > 0) {
        spiral(state.turns, DOSA_R - 32)
        ctx.lineWidth = 9
        ctx.strokeStyle = mixColor('#D9BC7C', '#3A1A12', burn)
        spiral(state.turns, DOSA_R - 32)
      }
      ctx.restore()
    }

    // The finished dosa flips, turns golden and becomes the O.
    if (t >= 8.3) {
      const flip = span(t, 8.5, 9.4)
      const home = inOut(span(t, 9.35, 10.1))
      const settle = t - 10.1
      const squash = settle > 0 ? 1 - 0.24 * Math.exp(-settle * 7) * Math.cos(settle * 22) : 1
      const r = mix(DOSA_R, 150 * word.s, home)
      const spin = Math.cos(flip * Math.PI * 3)
      ctx.save()
      ctx.globalAlpha = span(t, 8.3, 8.45)
      ctx.translate(mix(pan.x, slot.x, home), mix(pan.y, slot.y, home) - Math.sin(flip * Math.PI) * 300 + r)
      ctx.scale(2 - squash, squash)
      ctx.translate(0, -r)
      ctx.scale(1, Math.max(0.05, Math.abs(spin)))
      dosa(r, 70 * word.s * home, flip > 0.17 ? 1 : 0)
      if (home === 1) {
        ctx.scale(word.s, word.s)
        const blink = [10.4, 10.81, 11.63].some(b => Math.abs(t - b) < 0.07)
        eye(55, -95, { x: 0, y: 0 }, blink ? 0 : 1)
      }
      ctx.restore()
    }

    smoke(t, pan.x, pan.y)
    card(t, view.card, state)

    if (state.failed) {
      const hit = span(t, 5.2, 5.38)
      const leave = 1 - span(t, 6.5, 6.7)
      ctx.save()
      ctx.globalAlpha = hit * leave
      ctx.translate(pan.x, pan.y + 20)
      ctx.rotate(-0.12)
      ctx.scale(mix(2.4, 1, out(hit)), mix(2.4, 1, out(hit)))
      ctx.fillStyle = CREAM
      ctx.fillRect(-275, -78, 550, 156)
      text('FAILED', 0, 44, `800 124px ${SANS}`, RED, 'center')
      ctx.restore()
    }

    const tag = out(span(t, 10.5, 11))
    if (tag > 0) {
      ctx.globalAlpha = tag
      text('DSA, made crisp.', word.x, word.y + 285 * word.s + (1 - tag) * 30, `600 ${view.stage.w === 1000 ? 62 : 68}px ${SANS}`, INK, 'center')
      ctx.globalAlpha = 1
    }
  }

  const frozen = new URLSearchParams(location.search).get('t')
  let start = 0
  let now = 0
  let playing = false

  function frame (stamp) {
    if (!playing) return
    now = Math.min(END, (stamp - start) / 1000)
    render(Math.max(0, now))
    if (now >= END) finish()
    else requestAnimationFrame(frame)
  }

  function play () {
    start = performance.now()
    playing = true
    control.textContent = 'Skip'
    requestAnimationFrame(frame)
  }

  function finish () {
    playing = false
    now = END
    control.textContent = 'Replay'
    render(END)
  }

  control.addEventListener('click', () => playing ? finish() : play())
  window.addEventListener('resize', () => render(now))

  if (frozen !== null && Number.isFinite(Number(frozen))) {
    now = clamp(Number(frozen), 0, END)
    control.hidden = true
    render(now)
  } else if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finish()
  } else {
    play()
  }
})()
