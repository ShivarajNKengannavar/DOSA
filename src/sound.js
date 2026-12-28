import { T, LINE } from './story.js'

function noiseBuffer (ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

// Everything is synthesised, so there are no audio files. Returns a stop function.
export function playScore (ctx, zero) {
  const master = ctx.createGain()
  const squeeze = ctx.createDynamicsCompressor()
  master.gain.value = 0.62
  master.connect(squeeze).connect(ctx.destination)
  const hiss = noiseBuffer(ctx)

  const envelope = (at, peak, length, attack = 0.004) => {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(peak, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    gain.connect(master)
    return gain
  }
  const tone = (when, from, to, length, peak, type = 'sine', attack) => {
    const at = zero + when
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(from, at)
    osc.frequency.exponentialRampToValueAtTime(to, at + length)
    osc.connect(envelope(at, peak, length, attack))
    osc.start(at)
    osc.stop(at + length + 0.05)
  }
  const air = (when, length, peak, freq, to = freq, q = 1, type = 'bandpass', attack = 0.004) => {
    const at = zero + when
    const source = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    source.buffer = hiss
    source.loop = true
    filter.type = type
    filter.Q.value = q
    filter.frequency.setValueAtTime(freq, at)
    filter.frequency.exponentialRampToValueAtTime(to, at + length)
    source.connect(filter).connect(envelope(at, peak, length, attack))
    source.start(at, Math.random())
    source.stop(at + length + 0.05)
  }
  const thud = (when, weight = 1) => {
    tone(when, 150 / weight, 42, 0.32, 0.85)
    air(when, 0.07, 0.3, 900, 300, 0.7, 'lowpass')
  }
  const pluck = (when, freq, peak = 0.22, length = 0.9) => {
    tone(when, freq, freq * 0.998, length, peak, 'triangle')
    tone(when, freq * 2, freq * 2, length * 0.5, peak * 0.3)
  }

  Object.values(T.drop).forEach((at, i) => { thud(at); pluck(at, [196, 247, 294][i], 0.13, 0.5) })
  air(T.roll, T.hop - T.roll, 0.28, 130, 320, 1.4, 'bandpass', 0.4)
  tone(T.hop, 260, 620, 0.28, 0.2)
  thud(T.land, 1.2)
  pluck(T.land, 392, 0.2)
  air(T.away, 0.7, 0.2, 400, 2400, 0.8, 'bandpass', 0.35)
  thud(T.parenL, 0.8)
  thud(T.parenR, 0.8)
  thud(T.n)
  thud(T.square, 1.7)
  ;[98, 147, 233].forEach(f => tone(T.square, f, f, 1.6, 0.12, 'triangle', 0.02))

  air(T.run, T.fail - T.run, 0.2, 4200, 7000, 0.5, 'bandpass', 0.25)
  for (let p = 0; p < 1; p += 0.012 + 0.05 * (1 - p)) tone(T.run + p * (T.fail - T.run), 500 + p * 1300, 480 + p * 1300, 0.035, 0.07, 'square')
  ;[55, 58.3, 82.4].forEach(f => tone(T.burn, f, f * 1.5, T.fail - T.burn, 0.13, 'sawtooth', 1.2))
  thud(T.fail, 2)
  tone(T.fail, 311, 147, 0.75, 0.16, 'sawtooth')
  tone(T.fail, 233, 110, 0.75, 0.16, 'sawtooth')

  const keys = LINE.slow.length + LINE.fast.length
  for (let i = 0; i < keys; i++) air(T.edit + (T.typed - T.edit) * i / keys, 0.03, 0.2, 2600 + (i % 4) * 350, 1800, 2)
  pluck(T.typed + 0.05, 784, 0.16, 0.5)
  tone(T.fall, 1400, 500, 0.12, 0.2, 'triangle')
  ;[0.62, 1.0, 1.24].forEach((d, i) => { thud(T.fall + d, 0.7 + i * 0.1); tone(T.fall + d, 620 - i * 90, 500, 0.12, 0.1, 'triangle') })

  air(T.rerun, T.golden - T.rerun + 0.5, 0.14, 5200, 6800, 0.5, 'bandpass', 0.2)
  ;[523, 659, 784, 988, 1175].forEach((f, i) => pluck(T.rerun + (i + 1) * (T.golden - T.rerun) / 5, f, 0.15, 0.6))
  air(T.flip, T.home - T.flip, 0.22, 500, 2600, 1.2, 'bandpass', 0.6)
  thud(T.home, 1.2)
  for (let i = 0; i < 16; i++) air(T.home + 0.01 + i * 0.013, 0.025, 0.45, 2400 + (i * 733) % 3800, 1500, 3)
  ;[196, 294, 392, 494, 587, 784].forEach((f, i) => pluck(T.home + 0.08 + i * 0.05, f, 0.17, 2.4))
  air(T.grow - 0.2, 0.2, 0.14, 500, 1500, 1.2, 'bandpass', 0.7)
  thud(T.grow, 1)
  air(T.grow + 0.02, 0.32, 0.18, 400, 3000, 1.4)
  ;[392, 587, 880].forEach((f, i) => pluck(T.grow + 0.24 + i * 0.05, f, 0.13, 1.8))
  pluck(T.tag + 0.2, 1175, 0.08, 1.6)

  return () => {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
    setTimeout(() => master.disconnect(), 200)
  }
}
