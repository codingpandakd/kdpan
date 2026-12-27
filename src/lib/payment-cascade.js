// Reusable halftone comet & spring state-change graph engine.
// Light-paper adaptation of the MIT-licensed incremental propagation visual
// from anomalyco/blood: site/{Comet,Halftone,Spring,StreamSfx,SfxVoice,Incremental}.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
export const unit = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const sq = (x) => x * x
export const smooth01 = (v) => {
  const c = unit(v)
  return c * c * (3 - 2 * c)
}

/** Critically-damped spring step matching blood-lang.org's Spring.tsx. */
export function advance(x, v, target, dt, duration = 0.4) {
  const w = (2 * Math.PI) / duration
  const offset = x - target
  const k = v + w * offset
  const decay = Math.exp(-w * dt)
  return {
    x: target + (offset + k * dt) * decay,
    v: (v - w * k * dt) * decay,
  }
}

const TAU = Math.PI * 2
const hash01 = (a, b, c) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul(h ^ Math.imul(b, 0xc2b2ae35), 0x27d4eb2f)
  h = Math.imul(h ^ Math.imul(c, 0x165667b1), 0x9e3779b1)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function lcg(seedVal) {
  let s = seedVal >>> 0
  return () => (s = Math.imul(s, 16807) >>> 0) / 4294967296
}

// Seeded 256x256 value noise so grain belongs to the wire, never to a frame clock.
const noiseGrid = Float32Array.from({ length: 256 * 256 }, lcg(314159))
const sampleGrid = (x, y) => noiseGrid[(x & 255) | ((y & 255) << 8)]
export function noise(x, y) {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = x - i
  const fy = y - j
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  return (
    ((1 - u) * sampleGrid(i, j) + u * sampleGrid(i + 1, j)) * (1 - v) +
    ((1 - u) * sampleGrid(i, j + 1) + u * sampleGrid(i + 1, j + 1)) * v
  )
}

function finishCurve(pts, spacing) {
  const n = pts.length
  const cum = new Float64Array(n)
  for (let i = 1; i < n; i++) {
    cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  }
  const len = cum[n - 1]
  const count = Math.max(2, Math.ceil(len / spacing) + 1)
  const ds = len > 0 ? len / (count - 1) : 1
  const xs = new Float32Array(count)
  const ys = new Float32Array(count)
  let seg = 0
  for (let i = 0; i < count; i++) {
    const target = i * ds
    while (seg < n - 2 && cum[seg + 1] < target) seg++
    const span = cum[seg + 1] - cum[seg]
    const u = span > 1e-6 ? (target - cum[seg]) / span : 0
    xs[i] = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * u
    ys[i] = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * u
  }
  const txs = new Float32Array(count)
  const tys = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const a = Math.max(0, i - 1)
    const b = Math.min(count - 1, i + 1)
    const dx = xs[b] - xs[a]
    const dy = ys[b] - ys[a]
    const h = Math.hypot(dx, dy) || 1
    txs[i] = dx / h
    tys[i] = dy / h
  }
  const ex = xs[count - 1]
  const ey = ys[count - 1]
  const back = Math.max(0, count - 4)
  const ang = Math.atan2(ey - ys[back], ex - xs[back])
  return {
    len,
    ds,
    count,
    xs,
    ys,
    txs,
    tys,
    ex,
    ey,
    ax: ex - Math.cos(ang - 0.5) * 6.2,
    ay: ey - Math.sin(ang - 0.5) * 6.2,
    bx: ex - Math.cos(ang + 0.5) * 6.2,
    by: ey - Math.sin(ang + 0.5) * 6.2,
  }
}

/** Sample a chain of cubic Beziers (start, then c1, c2, end per segment) into an arclength LUT. */
export function cubicCurve(route, spacing = 1.6) {
  const pts = [route[0]]
  for (let k = 0; k + 3 < route.length; k += 3) {
    const [a, b, c, e] = [route[k], route[k + 1], route[k + 2], route[k + 3]]
    const steps = 36
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const m = 1 - t
      const m2 = m * m
      const t2 = t * t
      pts.push([
        m2 * m * a[0] + 3 * m2 * t * b[0] + 3 * m * t2 * c[0] + t2 * t * e[0],
        m2 * m * a[1] + 3 * m2 * t * b[1] + 3 * m * t2 * c[1] + t2 * t * e[1],
      ])
    }
  }
  return finishCurve(pts, spacing)
}

export function sampleCurve(curve, s, out) {
  const last = curve.count - 1
  if (s <= 0) {
    out.tx = curve.txs[0]
    out.ty = curve.tys[0]
    out.x = curve.xs[0] + out.tx * s
    out.y = curve.ys[0] + out.ty * s
    return
  }
  if (s >= curve.len) {
    const over = s - curve.len
    out.tx = curve.txs[last]
    out.ty = curve.tys[last]
    out.x = curve.xs[last] + out.tx * over
    out.y = curve.ys[last] + out.ty * over
    return
  }
  const u = s / curve.ds
  const i = Math.min(last - 1, u | 0)
  const f = u - i
  out.x = curve.xs[i] + (curve.xs[i + 1] - curve.xs[i]) * f
  out.y = curve.ys[i] + (curve.ys[i + 1] - curve.ys[i]) * f
  out.tx = curve.txs[i] + (curve.txs[i + 1] - curve.txs[i]) * f
  out.ty = curve.tys[i] + (curve.tys[i + 1] - curve.tys[i]) * f
}

// Quantized light-paper ink palette (6 accent x 4 coolness x 24 alpha), plus deep emerald nib.
const R_N = 6
const C_N = 4
const A_N = 24
const BUCKETS = R_N * C_N * A_N
const HOT_BUCKET = BUCKETS

function buildPalette(base, baseCool, tint, tintCool, hot) {
  const out = new Array(BUCKETS + 1)
  for (let ri = 0; ri < R_N; ri++) {
    const accent = ri / (R_N - 1)
    for (let ci = 0; ci < C_N; ci++) {
      const cool = ci / (C_N - 1)
      const pr = base[0] + (baseCool[0] - base[0]) * cool
      const pg = base[1] + (baseCool[1] - base[1]) * cool
      const pb = base[2] + (baseCool[2] - base[2]) * cool
      const rr = tint[0] + (tintCool[0] - tint[0]) * cool
      const rg = tint[1] + (tintCool[1] - tint[1]) * cool
      const rb = tint[2] + (tintCool[2] - tint[2]) * cool
      const r = Math.round(pr + (rr - pr) * accent)
      const g = Math.round(pg + (rg - pg) * accent)
      const b = Math.round(pb + (rb - pb) * accent)
      for (let ai = 0; ai < A_N; ai++) {
        const a = 0.09 + 0.91 * (ai / (A_N - 1))
        out[(ri * C_N + ci) * A_N + ai] = `rgba(${r},${g},${b},${a.toFixed(2)})`
      }
    }
  }
  out[HOT_BUCKET] = hot
  return out
}

// Warm charcoal ink -> muted graphite; kdpan green -> softer moss; hot head -> deep emerald.
const PALETTE = buildPalette([28, 27, 25], [111, 110, 105], [29, 122, 79], [46, 138, 95], "#145c3a")

export class InkBatch {
  constructor() {
    this.data = new Array(BUCKETS + 1).fill(null)
    this.len = new Int32Array(BUCKETS + 1)
    this.touched = []
  }

  push(x, y, d, red, cool, alpha) {
    if (d <= 0.24 || alpha <= 0.035) return
    let idx
    if ((alpha >= 0.99 && red < 0.04 && cool < 0.04 && d > 1.75) || (red > 0.85 && alpha >= 0.98 && d > 1.75)) {
      idx = HOT_BUCKET
    } else {
      const ri = clamp(Math.round(red * (R_N - 1)), 0, R_N - 1)
      const ci = clamp(Math.round(cool * (C_N - 1)), 0, C_N - 1)
      const ai = clamp(Math.round(((alpha - 0.09) / 0.91) * (A_N - 1)), 0, A_N - 1)
      idx = (ri * C_N + ci) * A_N + ai
    }
    let arr = this.data[idx]
    const n = this.len[idx]
    if (!arr) {
      arr = this.data[idx] = new Float32Array(384)
    } else if (n + 3 > arr.length) {
      const grown = new Float32Array(arr.length * 2)
      grown.set(arr)
      arr = this.data[idx] = grown
    }
    if (n === 0) this.touched.push(idx)
    arr[n] = x - d * 0.5
    arr[n + 1] = y - d * 0.5
    arr[n + 2] = d
    this.len[idx] = n + 3
  }

  flush(ctx) {
    for (let t = 0; t < this.touched.length; t++) {
      const idx = this.touched[t]
      const n = this.len[idx]
      const arr = this.data[idx]
      ctx.fillStyle = PALETTE[idx]
      for (let i = 0; i < n; i += 3) {
        const d = arr[i + 2]
        ctx.fillRect(arr[i], arr[i + 1], d, d)
      }
      this.len[idx] = 0
    }
    this.touched.length = 0
  }
}

const ptScratch = { x: 0, y: 0, tx: 1, ty: 0 }

/** Deterministic halftone ink comet along a curve, with optional mid-flight dissolution. */
export function drawComet(batch, curve, opts) {
  const s0 = opts.s0
  const s1 = opts.s1
  const power = opts.power ?? 1
  if (power <= 0.01 || s1 <= s0 + 0.25) return

  const scale = opts.scale ?? 1
  const step = opts.step ?? 1.9
  const half = step * 0.5
  const rest = unit(opts.rest ?? 0)
  const headGain = unit(opts.headGain ?? 1)
  const turn = opts.turn ?? Infinity
  const turnSoft = opts.turnSoft ?? 13
  const turnAmt = unit(opts.turnAmt ?? (turn < Infinity ? 1 : 0))
  const cold = unit(opts.cold ?? 0)
  const tint = unit(opts.tint ?? 0)
  const whiteHead = opts.whiteHead ?? 0
  const tailLen = opts.tailLen ?? 170
  const trail = opts.trail ?? Infinity
  const die = unit(opts.die ?? 0)
  const dissolveAll = !!opts.dissolveAll
  const rowSeed = opts.seed
  const offY = opts.dy ?? 0

  const stretch = clamp(opts.stretch ?? 0, -0.45, 0.9)
  const wideMul = 1 - stretch * 0.17
  const headXMul = 1 + stretch * 0.42
  const born = unit((s1 - s0) / (12 * scale + 2))
  const sStart = Math.max(s0 - 4 * scale, s1 - trail - 6 * scale)
  const sEnd = s1 + (11 - 4 * rest) * scale * (0.45 + 0.55 * headGain) * Math.max(0.75, headXMul)
  const i0 = Math.floor(sStart / half)
  const i1 = Math.ceil(sEnd / half)
  const invTrail = trail < Infinity ? 1 / Math.max(12, trail * 0.6) : 0
  const invStart = 1 / Math.max(10, 38 * scale)
  const headRadSq = 54 * scale * scale
  const headXRadSq = headRadSq * headXMul * headXMul
  const headStrength = (1.65 - 0.58 * rest) * headGain
  const driftEase = 1 - (1 - die) * (1 - die) * (1 - die)
  const scatterEase = 1 - (1 - die) * (1 - die)
  const blush = die > 0 ? Math.sin(Math.min(1, die / 0.65) * Math.PI) * 0.55 : 0

  for (let i = i0; i <= i1; i++) {
    const s = i * half
    const dx = s1 - s
    const odd = i & 1
    let soft = smooth01((s - s0 + 4 * scale) * invStart)
    if (trail < Infinity) soft *= smooth01((s - (s1 - trail)) * invTrail)
    if (soft <= 0.004 && dx > 12 * scale) continue

    const turnRed = turnAmt > 0 && turn < Infinity
      ? unit((s - turn + turnSoft * 0.22) / turnSoft) * turnAmt
      : 0
    const wh = whiteHead > 0 ? smooth01(dx / whiteHead) : 1
    const baseRed = Math.max(tint * wh, turnRed)

    let cutZone = 0
    if (die > 0) {
      cutZone = dissolveAll
        ? 1
        : turn < Infinity
          ? Math.max(smooth01((s - (turn - 12 * scale)) / (26 * scale)), Math.exp(-sq(dx / (22 * scale))) * 0.75)
          : Math.exp(-sq(dx / (34 * scale)))
    }
    const localDie = die * cutZone
    const tipFeather = localDie > 0 ? smooth01((dx + 9 * scale * (1 - localDie)) / (20 * scale)) : 1
    const frontFall = dx < 0 ? Math.exp(dx / (2.9 * scale)) : 1
    const wide =
      (2.85 +
        (5.4 - 2.9 * rest) * Math.exp(-Math.abs(dx) / (30 * scale)) * (0.4 + 0.6 * headGain) * wideMul +
        Math.max(0, dx) * 0.009) *
      scale
    const alongFall = 0.36 + 0.76 * Math.exp(-Math.max(0, dx) / tailLen)
    const headBase = headStrength * Math.exp(-(dx * dx) / headXRadSq) * (1 - localDie * 0.97)

    let colCool = Math.max(cold * (1 - baseRed * 0.4), localDie * 0.88 * (1 - blush * 0.65))
    let colAlpha = 1 - cold * (1 - baseRed) * 0.34
    let colRed = baseRed
    if (localDie > 0) {
      colRed = baseRed * (1 - localDie * 0.32 + blush * 0.38)
      colAlpha *= dissolveAll ? 1 - localDie : 1 - localDie * 0.34
    }
    colRed = unit(colRed)
    colCool = unit(colCool)

    sampleCurve(curve, s, ptScratch)
    const nx = -ptScratch.ty
    const ny = ptScratch.tx
    const jLim = Math.min(9, Math.ceil((wide * 2.2) / step))
    const jStart = -jLim + ((jLim & 1) ^ odd)
    const invWide = 1 / Math.max(0.8, wide)
    const nxCoord = s * 0.052 + rowSeed * 31.7

    for (let j = jStart; j <= jLim; j += 2) {
      const dy = j * step
      const nVal = noise(nxCoord, (j + 11) * 0.62)
      const tail = Math.exp(-sq(dy * invWide)) * alongFall * (0.42 + 0.94 * nVal) * frontFall
      const head = headBase * Math.exp(-(dy * dy) / headRadSq)
      let lum = (tail * soft * (1 - localDie * 0.35 * (1 - tipFeather)) + head) * power * born

      let px = ptScratch.x + nx * dy
      let py = ptScratch.y + ny * dy + offY
      let a = colAlpha
      let r = colRed

      if (localDie > 0.005) {
        const h1 = hash01(i, j, rowSeed)
        const h2 = hash01(i + 17, j - 9, rowSeed + 3)
        const h3 = hash01(i - 5, j + 23, rowSeed + 7)
        const nearTip = dissolveAll ? 1 : smooth01(1.15 - Math.abs(dx) / (28 * scale))
        const lift = localDie * (0.28 + 0.95 * nearTip)
        const driftS = (1.5 + h1 * 11.5) * driftEase * lift * scale
        const driftN = ((h2 - 0.5) * 14 + (0.6 + h3 * 4.5) * localDie) * scatterEase * lift * scale
        px += ptScratch.tx * driftS + nx * driftN
        py += ptScratch.ty * driftS + ny * driftN

        if (nearTip > 0.05 || dissolveAll) {
          const keep = dissolveAll ? 0 : h3 > 0.52 ? 0.28 + (0.38 * (h3 - 0.52)) / 0.48 : 0
          const fade = smooth01(1 - (localDie - h1 * 0.24) / (0.44 + h2 * 0.38))
          const survive = Math.max(keep, fade)
          const mixSurv = 1 - nearTip + nearTip * survive
          lum *= 0.46 + 0.54 * mixSurv
          a *= mixSurv * (0.58 + 0.42 * tipFeather + keep * 0.5)
        } else {
          lum *= 1 - localDie * 0.26 * (1 - tipFeather * 0.4)
          a *= 1 - localDie * 0.28
        }
        if (blush > 0.1 && h2 > 0.55) r = unit(r + blush * 0.4)
      }

      const d = step * Math.min(1, lum)
      if (d > 0.26 && a > 0.04) batch.push(px, py, d, r, colCool, a)
    }
  }
}

/** Warm graphite stippled idle wire track plus muted chevron arrowhead. */
export function drawTrack(ctx, curve, seedVal, alpha = 0.34) {
  const pitch = 2.9
  ctx.fillStyle = `rgba(111,110,105,${alpha})`
  for (let s = 3; s <= curve.len - 2; s += pitch) {
    sampleCurve(curve, s, ptScratch)
    const edge = smooth01(s / 10) * smooth01((curve.len - s) / 8)
    const n = noise(s * 0.07 + seedVal * 17, seedVal * 5)
    const off = (n - 0.5) * 1.1
    const d = (0.68 + 0.42 * n) * (0.45 + 0.55 * edge)
    if (d > 0.28) {
      ctx.fillRect(ptScratch.x - ptScratch.ty * off - d * 0.5, ptScratch.y + ptScratch.tx * off - d * 0.5, d, d)
    }
  }
  ctx.strokeStyle = `rgba(111,110,105,0.45)`
  ctx.lineWidth = 0.95
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.beginPath()
  ctx.moveTo(curve.ax, curve.ay)
  ctx.lineTo(curve.ex, curve.ey)
  ctx.lineTo(curve.bx, curve.by)
  ctx.stroke()
}

/** Lit chevron interpolating from charcoal (40,39,37) to kdpan green (29,122,79). */
export function drawArrow(ctx, curve, accent, alpha) {
  if (alpha <= 0.03) return
  const r = Math.round(40 + (29 - 40) * accent)
  const g = Math.round(39 + (122 - 39) * accent)
  const b = Math.round(37 + (79 - 37) * accent)
  ctx.strokeStyle = `rgba(${r},${g},${b},${alpha.toFixed(2)})`
  ctx.lineWidth = 1.15
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.beginPath()
  ctx.moveTo(curve.ax, curve.ay)
  ctx.lineTo(curve.ex, curve.ey)
  ctx.lineTo(curve.bx, curve.by)
  ctx.stroke()
}

/** Halftone radial arrival burst. */
export function drawBurst(batch, x, y, opts) {
  const { progress, radius, red, alpha, seed: s0, count = 14 } = opts
  if (progress <= 0 || progress >= 1 || alpha <= 0.01) return
  const expand = 1 - (1 - progress) * (1 - progress) * (1 - progress)
  const fade = smooth01(progress / 0.14) * smooth01((1 - progress) / 0.78)
  for (let i = 0; i < count; i++) {
    const h1 = hash01(i, s0, 11)
    const h2 = hash01(i, s0, 29)
    const ang = (i / count) * TAU + (h1 - 0.5) * 0.55
    const dist = radius * (0.28 + 0.72 * h2) * expand
    const px = x + Math.cos(ang) * dist
    const py = y + Math.sin(ang) * dist
    const d = (0.65 + 0.95 * h1) * (0.35 + 0.65 * fade)
    batch.push(px, py, d, red, 0.2 * progress, alpha * fade * (0.55 + 0.45 * h2))
  }
}

/** Procedural Web Audio micro-foley for state-change arrival ticks. */
export function createStreamSfx() {
  let ac = null
  let bus = null
  let muted = false
  let heat = 0
  let lastAny = -1e9
  let lastTick = -1e9
  let noiseBuf = null

  function ensureContext() {
    if (muted || typeof window === "undefined") return null
    const Ctor = window.AudioContext || window.webkitAudioContext
    if (!Ctor) return null
    if (!ac) {
      ac = new Ctor()
      noiseBuf = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.5), ac.sampleRate)
      const data = noiseBuf.getChannelData(0)
      let s = 0x517cc1b7 >>> 0
      for (let i = 0; i < data.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0
        data[i] = s / 2147483648 - 1
      }
    }
    return ac
  }

  function unlock() {
    const ctx = ensureContext()
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {})
    return !!ctx
  }

  function setMuted(next) {
    muted = !!next
    if (muted && bus) {
      bus.disconnect()
      bus = null
    }
  }

  function swell(ctx, dest, t, peak, attack, length) {
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    g.connect(dest)
    return g
  }

  function tone(ctx, out, t, from, to, length) {
    const o = ctx.createOscillator()
    o.type = "sine"
    o.frequency.setValueAtTime(Math.max(40, from), t)
    o.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + length)
    o.connect(out)
    o.start(t)
    o.stop(t + lenSafe(length))
  }

  const lenSafe = (length) => length + 0.008

  function air(ctx, out, t, f0, f1, q, length, offset) {
    if (!noiseBuf) return
    const src = ctx.createBufferSource()
    const band = ctx.createBiquadFilter()
    src.buffer = noiseBuf
    band.type = "bandpass"
    band.Q.value = q
    band.frequency.setValueAtTime(Math.max(80, f0), t)
    band.frequency.exponentialRampToValueAtTime(Math.max(80, f1), t + length)
    src.connect(band).connect(out)
    src.start(t, offset, lenSafe(length))
  }

  function tick(kind, pan = 0, pitch = 1, armed = false) {
    if (!armed || muted || typeof document === "undefined" || document.hidden) return
    const ctx = ensureContext()
    if (!ctx || ctx.state !== "running") return
    const now = performance.now()
    if (now - lastTick < 24) return
    lastTick = now
    heat = Math.min(1, heat * Math.exp((lastAny - now) / 700) + 0.09)
    lastAny = now
    const damp = 1 - 0.65 * Math.max(0, heat - 0.35)
    if (damp < 0.15) return
    if (!bus) {
      bus = ctx.createGain()
      bus.connect(ctx.destination)
    }
    const p = clamp(pitch, 0.5, 2)
    const t = ctx.currentTime
    const off = Math.random() * 0.32
    let dest = bus
    if (Math.abs(pan) >= 0.01 && typeof ctx.createStereoPanner === "function") {
      const sp = ctx.createStereoPanner()
      sp.pan.value = clamp(pan, -0.38, 0.38)
      sp.connect(bus)
      dest = sp
    }
    if (kind === "rerun") {
      air(ctx, swell(ctx, dest, t, 0.078 * damp, 0.0007, 0.016), t, 4600 * p, 3400 * p, 2.0, 0.016, off)
      tone(ctx, swell(ctx, dest, t, 0.048 * damp, 0.0008, 0.028), t, 1340 * p, 1460 * p, 0.028)
    } else if (kind === "recheck") {
      air(ctx, swell(ctx, dest, t, 0.064 * damp, 0.0007, 0.015), t, 3200 * p, 2300 * p, 1.9, 0.015, off)
      tone(ctx, swell(ctx, dest, t, 0.04 * damp, 0.0008, 0.024), t, 860 * p, 710 * p, 0.024)
    } else if (kind === "may") {
      air(ctx, swell(ctx, dest, t, 0.048 * damp, 0.0007, 0.013), t, 2800 * p, 2000 * p, 1.8, 0.013, off)
      tone(ctx, swell(ctx, dest, t, 0.026 * damp, 0.0008, 0.02), t, 720 * p, 580 * p, 0.02)
    } else {
      air(ctx, swell(ctx, dest, t, 0.036 * damp, 0.0007, 0.012), t, 2400 * p, 1750 * p, 1.7, 0.012, off)
      tone(ctx, swell(ctx, dest, t, 0.02 * damp, 0.0008, 0.017), t, 590 * p, 470 * p, 0.017)
    }
  }

  return {
    unlock,
    tick,
    setMuted,
    isMuted: () => muted,
    dispose() {
      if (bus) bus.disconnect()
      bus = null
      if (ac) {
        ac.close().catch(() => {})
        ac = null
      }
    },
  }
}

const SVG_NS = "http://www.w3.org/2000/svg"
const wireDuration = (curve) => clamp(0.085 + curve.len / 2800, 0.1, 0.21)
const NODE_PAUSE = 0.022
const TICK_PRIORITY = { rerun: 4, recheck: 3, may: 2, cached: 1, edited: 0, idle: 0 }
const ARIA_STATE = {
  idle: "unchanged",
  edited: "origin",
  cached: "synced",
  may: "standby",
  recheck: "updated",
  rerun: "triggered",
}

function kindStyle(kind) {
  if (kind === "recheck" || kind === "rerun") return [0.92, 0.96, 0.06]
  if (kind === "may") return [0.64, 0.34, 0.24]
  if (kind === "cached") return [0.54, 0.08, 0.22]
  return [0, 0, 0.28]
}

function buildTrackPlate(curves, w, h, dpr) {
  const plate = document.createElement("canvas")
  plate.width = Math.round(w * dpr)
  plate.height = Math.round(h * dpr)
  const ctx = plate.getContext("2d")
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  curves.forEach((curve, i) => drawTrack(ctx, curve, i + 1, 0.34))
  return plate
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  return el
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** Lightweight light-mode JSON/contract syntax highlighter for diff blocks. */
export function highlightContract(code) {
  const tokens =
    /("(?:\\.|[^"\\])*")(?=\s*:)|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|\b(-?\d+(?:\.\d+)?)\b|([{}\[\],:])/g
  let out = ""
  let last = 0
  for (const m of code.matchAll(tokens)) {
    out += escapeHtml(code.slice(last, m.index))
    const raw = escapeHtml(m[0])
    if (m[1]) out += `<span class="tok-key">${raw}</span>`
    else if (m[2]) out += `<span class="tok-str">${raw}</span>`
    else if (m[3]) out += `<span class="tok-kw">${raw}</span>`
    else if (m[4]) out += `<span class="tok-num">${raw}</span>`
    else out += `<span class="tok-op">${raw}</span>`
    last = m.index + m[0].length
  }
  out += escapeHtml(code.slice(last))
  return out
}

const diffLine = (mark, code) =>
  `<span class="ic-line" data-mark="${mark}"><span class="ic-mark" aria-hidden="true">${mark}</span><span class="ic-code">${highlightContract(code)}</span></span>`

const PAYMENT_NODES = [
  { label: "event_bus", interactive: true, terminal: false },
  { label: "ledger", interactive: true, terminal: false },
  { label: "dunning", interactive: true, terminal: false },
  { label: "payouts", interactive: true, terminal: false },
  { label: "access", interactive: true, terminal: false },
  { label: "webhooks", interactive: true, terminal: false },
  { label: "studio_erp", interactive: false, terminal: true },
  { label: "turnstile", interactive: false, terminal: true },
  { label: "agency_api", interactive: false, terminal: true },
]

const PAYMENT_EDGES = [
  [0, 1],
  [0, 2],
  [1, 3],
  [1, 4],
  [3, 5],
  [4, 5],
  [5, 6],
  [4, 7],
  [2, 8],
]

const MODE_META = {
  soft_decline: {
    states: ["edited", "recheck", "rerun", "may", "recheck", "rerun", "cached", "recheck", "may"],
    tags: ["", "overdue", "retry D+3", "hold fee", "7d grace", "emit", "synced", "soft warn", "standby"],
    summary: (selName) =>
      selName === "dunning"
        ? "dunning · retries exhausted? escalate dossier to certified agency_api"
        : `${selName} · AM04 soft decline · overdue · 7d grace · agency standby`,
  },
  bank_match: {
    states: ["edited", "recheck", "rerun", "recheck", "recheck", "rerun", "cached", "rerun", "rerun"],
    tags: ["", "settled", "halted", "reconciled", "restored", "emit", "cleared", "unlock", "recall"],
    summary: (selName) =>
      `${selName} · PSD2/CAMT.053 match · dunning halted · agency recalled · gate unlocked`,
  },
  settled: {
    states: ["edited", "recheck", "idle", "recheck", "recheck", "rerun", "cached", "recheck", "idle"],
    tags: ["", "paid", "", "netted", "active", "emit", "booked", "ok", ""],
    summary: (selName) =>
      `${selName} · recurring debit settled · payout netted · dunning & collections untouched`,
  },
}

const CONTRACT_DIFFS = {
  soft_decline: {
    0: [
      [" ", "{"],
      ["-", '  "status": "submitted", "psp_code": "SEPA_SENT"'],
      ["+", '  "event_type": "payment.failed", "decline_class": "soft"'],
      ["+", '  "reason": "insufficient_funds", "raw_code": "AM04",'],
      ["+", '  "idempotency_key": "evt_90218_am04_v1"'],
      [" ", "}"],
    ],
    1: [
      [" ", "{"],
      ["-", '  "invoice_id": "inv_4409", "state": "pending_settlement"'],
      ["+", '  "invoice_id": "inv_4409", "state": "overdue",'],
      ["+", '  "amount_minor": 4900, "currency": "EUR", "return_fee_minor": 350'],
      [" ", "}"],
    ],
    2: [
      [" ", "{"],
      ["-", '  "dunning_state": "inactive", "attempt": 1'],
      ["+", '  "dunning_state": "scheduled", "attempt": 2,'],
      ["+", '  "retry_at": "D+3", "escalate_agency_if_exhausted": true'],
      [" ", "}"],
    ],
    3: [
      [" ", "{"],
      ["-", '  "settlement_batch": "bat_2026_w52", "net_minor": 4815'],
      ["+", '  "settlement_batch": "bat_2026_w52", "reserve_hold_minor": 4900,'],
      ["+", '  "return_fee_posted": true, "payout_status": "adjusted"'],
      [" ", "}"],
    ],
    4: [
      [" ", "{"],
      ["-", '  "member_access": "active", "grace_until": null'],
      ["+", '  "member_access": "grace_period", "grace_until": "D+7",'],
      ["+", '  "turnstile_policy": "allow_with_desk_prompt"'],
      [" ", "}"],
    ],
    5: [
      [" ", "{"],
      ["+", '  "webhook": "payment.failed", "delivery": "signed_hmac",'],
      ["+", '  "subscribers": ["studio_erp", "member_app", "partner_bi"],'],
      ["+", '  "schema_version": "2026-01"'],
      [" ", "}"],
    ],
  },
  bank_match: {
    0: [
      [" ", "{"],
      ["-", '  "source": "sepa_debit", "invoice_state": "overdue"'],
      ["+", '  "event_type": "payment.settled", "rail": "psd2_xs2a",'],
      ["+", '  "camt053_ref": "CMT-55812-INV4409", "confidence": 1.0'],
      [" ", "}"],
    ],
    1: [
      [" ", "{"],
      ["-", '  "invoice_id": "inv_4409", "state": "overdue"'],
      ["+", '  "invoice_id": "inv_4409", "state": "settled",'],
      ["+", '  "matched_via": "bank_statement_feed", "balance_minor": 0'],
      [" ", "}"],
    ],
    2: [
      [" ", "{"],
      ["-", '  "dunning_state": "scheduled", "retry_at": "D+3"'],
      ["+", '  "dunning_state": "halted", "halt_reason": "external_bank_match",'],
      ["+", '  "agency_recall_sent": true'],
      [" ", "}"],
    ],
    3: [
      [" ", "{"],
      ["-", '  "settlement_status": "reserve_hold", "unmatched_cash": 4900'],
      ["+", '  "settlement_status": "reconciled", "camt053_line": 42,'],
      ["+", '  "release_hold": true'],
      [" ", "}"],
    ],
    4: [
      [" ", "{"],
      ["-", '  "member_access": "grace_period", "turnstile_policy": "warn"'],
      ["+", '  "member_access": "active", "grace_until": null,'],
      ["+", '  "turnstile_policy": "allow_instant_unlock"'],
      [" ", "}"],
    ],
    5: [
      [" ", "{"],
      ["+", '  "webhook": "payment.settled", "origin": "bank_connect",'],
      ["+", '  "effects": ["erp_clear", "turnstile_unlock", "agency_recall"]'],
      [" ", "}"],
    ],
  },
  settled: {
    0: [
      [" ", "{"],
      ["-", '  "status": "authorized", "token_type": "card_pan"'],
      ["+", '  "event_type": "payment.settled", "token_type": "network_token",'],
      ["+", '  "idempotency_key": "evt_90219_ok_v1", "dunning_required": false'],
      [" ", "}"],
    ],
    1: [
      [" ", "{"],
      ["-", '  "invoice_id": "inv_4410", "state": "open"'],
      ["+", '  "invoice_id": "inv_4410", "state": "paid",'],
      ["+", '  "amount_minor": 4900, "currency": "EUR", "posted_at": "T+0"'],
      [" ", "}"],
    ],
    2: [
      [" ", "{"],
      [" ", '  "dunning_state": "idle",'],
      [" ", '  "note": "payment settled cleanly — no retry or agency event emitted"'],
      [" ", "}"],
    ],
    3: [
      [" ", "{"],
      ["-", '  "gross_minor": 4900, "ic_plus_plus_fee_minor": 0'],
      ["+", '  "gross_minor": 4900, "ic_plus_plus_fee_minor": 64,'],
      ["+", '  "net_payout_minor": 4836, "batch": "bat_2026_w52"'],
      [" ", "}"],
    ],
    4: [
      [" ", "{"],
      ["-", '  "period_end": "2026-12-31", "entitlement": "pending"'],
      ["+", '  "period_end": "2027-01-31", "entitlement": "active",'],
      ["+", '  "turnstile_policy": "allow"'],
      [" ", "}"],
    ],
    5: [
      [" ", "{"],
      ["+", '  "webhook": "payment.settled", "delivery": "signed_hmac",'],
      ["+", '  "subscribers": ["studio_erp", "member_app"]'],
      [" ", "}"],
    ],
  },
}

/** Preset modeling how one canonical payment result ripples across platform services. */
export const PAYMENT_CASCADE_PRESET = {
  nodes: PAYMENT_NODES,
  edges: PAYMENT_EDGES,
  navWide: [
    { ArrowRight: 1, ArrowDown: 2, ArrowUp: 3 },
    { ArrowLeft: 0, ArrowRight: 4, ArrowUp: 3, ArrowDown: 2 },
    { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 4 },
    { ArrowLeft: 1, ArrowRight: 5, ArrowDown: 4 },
    { ArrowLeft: 1, ArrowUp: 3, ArrowRight: 5, ArrowDown: 2 },
    { ArrowLeft: 3, ArrowDown: 4 },
  ],
  navNarrow: [
    { ArrowDown: 1, ArrowRight: 2 },
    { ArrowUp: 0, ArrowDown: 3, ArrowRight: 2 },
    { ArrowLeft: 1, ArrowUp: 0, ArrowDown: 4 },
    { ArrowUp: 1, ArrowDown: 5, ArrowRight: 4 },
    { ArrowLeft: 5, ArrowUp: 2 },
    { ArrowUp: 3, ArrowRight: 4 },
  ],
  viewWide: [880, 232],
  viewNarrow: [340, 440],
  narrowBreakpoint: 560,
  posWide: [
    [58, 116],
    [228, 116],
    [228, 190],
    [404, 42],
    [404, 116],
    [580, 42],
    [724, 42, true],
    [724, 116, true],
    [724, 190, true],
  ],
  posNarrow: [
    [80, 32],
    [80, 124],
    [254, 124],
    [80, 216],
    [254, 308],
    [80, 308],
    [80, 400],
    [254, 400],
    [254, 216],
  ],
  routesWide: [
    [[110, 111], [136, 96], [160, 102], [186, 111]],
    [[110, 121], [126, 160], [148, 192], [182, 190]],
    [[268, 111], [296, 110], [312, 42], [358, 42]],
    [[268, 121], [292, 132], [332, 134], [362, 121]],
    [[448, 37], [474, 22], [504, 22], [530, 35]],
    [[446, 111], [482, 106], [496, 54], [530, 49]],
    [[628, 42], [656, 59], [684, 50], [710, 42]],
    [[446, 121], [502, 96], [568, 148], [608, 125], [648, 102], [678, 136], [710, 121]],
    [[272, 190], [326, 218], [412, 206], [488, 193], [564, 180], [634, 170], [710, 190]],
  ],
  routesNarrow: [
    [[80, 68], [97, 74], [80, 90], [80, 103]],
    [[130, 32], [176, 18], [244, 48], [254, 103]],
    [[80, 160], [63, 166], [80, 182], [80, 195]],
    [[118, 124], [160, 124], [130, 294], [214, 302]],
    [[80, 252], [97, 258], [80, 274], [80, 287]],
    [[214, 314], [182, 326], [156, 326], [128, 312]],
    [[80, 344], [63, 350], [80, 366], [80, 379]],
    [[254, 344], [271, 350], [254, 366], [254, 379]],
    [[254, 160], [237, 166], [254, 182], [254, 195]],
  ],
  modes: [
    { id: "soft_decline", label: "soft decline (AM04)" },
    { id: "bank_match", label: "bank match (PSD2)" },
    { id: "settled", label: "settled (ok)" },
  ],
  lead: "one canonical payment result.",
  cta: "click any service to trace its blast radius.",
  initialSelected: 0,
  initialMode: "soft_decline",
  analyze(sel, mode) {
    const meta = MODE_META[mode] || MODE_META.soft_decline
    const dist = new Array(PAYMENT_NODES.length).fill(99)
    dist[sel] = 0
    for (const q = [sel]; q.length; ) {
      const u = q.shift()
      for (const [a, b] of PAYMENT_EDGES) {
        if (a === u && dist[b] > dist[u] + 1) {
          dist[b] = dist[u] + 1
          q.push(b)
        }
      }
    }

    const states = PAYMENT_NODES.map((_, i) => {
      if (i === sel) return "edited"
      if (dist[i] >= 99) return "idle"
      const baseState = meta.states[i]
      if (baseState === "idle") return "idle"
      if (mode === "soft_decline" && sel === 2 && i === 8) return "rerun"
      return baseState
    })

    const tags = PAYMENT_NODES.map((_, i) => {
      if (i === sel || dist[i] >= 99 || states[i] === "idle") return ""
      if (mode === "soft_decline" && sel === 2 && i === 8) return "escalate"
      return meta.tags[i]
    })

    const edges = PAYMENT_EDGES.map(([a, b]) => {
      const to = states[b]
      const activeFrom = states[a] !== "idle"
      return {
        hop: dist[a],
        kind: dist[a] >= 99 || !activeFrom || to === "idle" || to === "edited" ? "idle" : to,
        src: states[a],
      }
    })

    return { dist, states, edges, tags }
  },
  formatStatus(sel, mode, plan) {
    const name = PAYMENT_NODES[sel].label
    const touched = PAYMENT_NODES.filter((_, i) => i !== sel && plan.states[i] !== "idle").map((n) => n.label)
    if (!touched.length) return `${name} · terminal leaf · no downstream effects`
    if (mode === "soft_decline" && sel === 2) return MODE_META.soft_decline.summary(name)
    if (sel === 0) return MODE_META[mode].summary(name)
    return `${name} → ${touched.join(", ")}`
  },
  renderDiff(sel, mode) {
    const rows = CONTRACT_DIFFS[mode]?.[sel] || CONTRACT_DIFFS.soft_decline[0]
    return rows.map(([mark, code]) => diffLine(mark, code)).join("")
  },
}

/**
 * Mount a reusable light-paper halftone ink-comet state-change graph inside `container`.
 * Returns { select(index), setMode(mode), replay(), setMuted(bool), destroy() }.
 */
export function createStateChangeGraph(container, config = PAYMENT_CASCADE_PRESET) {
  const {
    nodes: nodeDefs,
    edges,
    routesWide,
    routesNarrow,
    posWide,
    posNarrow,
    viewWide = [880, 232],
    viewNarrow = [340, 440],
    narrowBreakpoint = 560,
    modes = [{ id: "default", label: "change" }],
    initialSelected = 0,
    initialMode = modes[0].id,
    lead = "",
    cta = "click a node to trace change.",
    navWide = [],
    navNarrow = [],
    analyze,
    formatStatus,
    renderDiff,
    onChange,
  } = config

  const wideCurves = routesWide.map((r) => cubicCurve(r))
  const narrowCurves = routesNarrow.map((r) => cubicCurve(r))
  const sfx = createStreamSfx()
  const motionQuery = typeof window !== "undefined" && window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null
  const reducedMotion = () => !!motionQuery?.matches

  let sel = initialSelected
  let mode = initialMode
  let narrow = false
  let armed = false
  let hasMounted = false
  let rafId = 0
  let lastFrame = 0
  let simTime = 0
  let statusRaf = 0
  let diffRaf = 0
  let currentDiffEl = null

  const root = document.createElement("div")
  root.className = "ic-root"
  root.innerHTML = `
    <svg width="0" height="0" class="ic-ink-defs" aria-hidden="true">
      <defs>
        <filter id="kd-cascade-ink" x="-10%" y="-14%" width="120%" height="128%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.025 0.0325" numOctaves="2" seed="3" result="n"></feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap>
        </filter>
      </defs>
    </svg>
    <div class="ic-head">
      <div class="ic-tabs" role="tablist" aria-label="Payment scenario"></div>
      <div class="ic-actions">
        <button type="button" class="ic-ctrl ic-replay" aria-label="Replay propagation wave">replay</button>
        <button type="button" class="ic-ctrl ic-sound" aria-pressed="true" aria-label="Toggle sound effects">sound on</button>
      </div>
    </div>
    ${lead || cta ? `<p class="ic-try">${lead ? `<span class="ic-try-lead">${escapeHtml(lead)}</span> ` : ""}<span class="ic-try-cta"><span class="ic-try-tri" aria-hidden="true">▸</span> ${escapeHtml(cta)}</span></p>` : ""}
    <div class="ic-stat-box">
      <p class="ic-stat ic-stat-live" aria-live="polite"></p>
      <div class="ic-stat-sizer" aria-hidden="true"></div>
    </div>
    <div class="ic-stage">
      <canvas class="ic-canvas" aria-hidden="true"></canvas>
      <svg class="ic-svg" fill="none"></svg>
    </div>
    ${renderDiff ? `<div class="ic-diff"><div class="ic-diff-pages"></div></div>` : ""}
  `
  container.appendChild(root)

  const tabsEl = root.querySelector(".ic-tabs")
  const replayBtn = root.querySelector(".ic-replay")
  const soundBtn = root.querySelector(".ic-sound")
  const statLive = root.querySelector(".ic-stat-live")
  const statSizer = root.querySelector(".ic-stat-sizer")
  const stageEl = root.querySelector(".ic-stage")
  const canvas = root.querySelector(".ic-canvas")
  const svg = root.querySelector(".ic-svg")
  const diffPages = root.querySelector(".ic-diff-pages")

  // Reserve space for the tallest possible status line so layout never jumps.
  const allStats = []
  nodeDefs.forEach((n, i) => {
    if (!n.interactive) return
    modes.forEach((m) => {
      const p = analyze(i, m.id)
      allStats.push(formatStatus(i, m.id, p))
    })
  })
  statSizer.innerHTML = allStats.map((t) => `<p class="ic-stat">${escapeHtml(t)}</p>`).join("")

  // Tabs
  const tabBtns = modes.map((m) => {
    const b = document.createElement("button")
    b.type = "button"
    b.role = "tab"
    b.className = "ic-tab"
    b.textContent = m.label
    b.addEventListener("click", () => {
      arm()
      setMode(m.id, true)
    })
    tabsEl.appendChild(b)
    return { id: m.id, el: b }
  })

  function syncTabs() {
    tabBtns.forEach(({ id, el }) => {
      const active = id === mode
      el.setAttribute("aria-selected", active ? "true" : "false")
      el.tabIndex = active ? 0 : -1
      if (active) el.setAttribute("data-current", "")
      else el.removeAttribute("data-current")
    })
  }

  // Simulation state
  const batch = new InkBatch()
  const pulses = []
  const wires = edges.map(() => ({
    lit: 0,
    vLit: 0,
    toLit: 0,
    tint: 0,
    vTint: 0,
    toTint: 0,
    cold: 0.3,
    vCold: 0,
    toCold: 0.3,
    reach: 1,
    launchAt: -1,
    launchKind: "idle",
  }))
  const nodeSims = nodeDefs.map(() => ({
    state: "idle",
    next: "idle",
    tag: "",
    nextTag: "",
    arriveAt: -1,
    hop: 0,
    burstX: 0,
    burstY: 0,
    burst: 1,
    burstRed: 0,
    burstAlpha: 0,
    dirX: 1,
    dirY: 0,
    bump: 0,
    vBump: 0,
  }))
  const plates = {}
  let svgNodes = []
  let svgTagEls = []

  const curCurves = () => (narrow ? narrowCurves : wideCurves)
  const curPos = () => (narrow ? posNarrow : posWide)
  const curView = () => (narrow ? viewNarrow : viewWide)
  const curCh = () => (narrow ? 9.1 : 9.6)

  function syncNodeVisual(i) {
    const el = svgNodes[i]
    const tagEl = svgTagEls[i]
    const n = nodeSims[i]
    if (!el) return
    if (el.dataset.state !== n.state) el.dataset.state = n.state
    const hasTag = n.state !== "idle" && n.state !== "edited" && Boolean(n.tag)
    if (hasTag) el.setAttribute("data-has-tag", "1")
    else el.removeAttribute("data-has-tag")
    if (tagEl && tagEl.textContent !== n.tag) tagEl.textContent = n.tag
  }

  function buildSvgNodes() {
    svg.innerHTML = ""
    const [vw, vh] = curView()
    const pos = curPos()
    const ch = curCh()
    svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`)
    if (narrow) svg.setAttribute("data-narrow", "")
    else svg.removeAttribute("data-narrow")
    const group = svgEl("g", { role: "group", "aria-label": "Payment services" })
    svgTagEls = []
    svgNodes = nodeDefs.map((def, i) => {
      const [x, y, start] = pos[i]
      const w = def.label.length * ch
      const left = start ? x : x - w / 2
      const anchor = start ? "start" : "middle"
      const hw = Math.max(w + 28, narrow ? 104 : 84)
      const g = svgEl("g", {
        class: def.interactive ? "ic-node" : "ic-node ic-test",
        "data-state": nodeSims[i].state,
      })
      if (def.interactive) {
        g.setAttribute("role", "button")
        g.setAttribute("tabindex", i === sel ? "0" : "-1")
        g.setAttribute("aria-pressed", i === sel ? "true" : "false")
        g.appendChild(svgEl("rect", { class: "ic-hit", x: left - 12, y: y - 24, width: Math.max(hw, w + 24), height: 52 }))
        g.addEventListener("click", () => {
          arm()
          select(i, true)
        })
        g.addEventListener("keydown", (e) => onNodeKey(i, e))
      }
      g.appendChild(svgEl("rect", { class: "ic-pill", x: left - 10, y: y - 11.5, width: w + 20, height: 23, rx: 11.5 }))
      g.appendChild(svgEl("rect", { class: "ic-stamp", x: left - 7, y: y - 12.5, width: w + 14, height: 25, rx: 2 }))
      const nameEl = svgEl("text", {
        class: "ic-name",
        x,
        y,
        "text-anchor": anchor,
        "dominant-baseline": "central",
      })
      nameEl.textContent = def.label
      g.appendChild(nameEl)

      const tagEl = svgEl("text", {
        class: "ic-tag",
        x,
        y: y + 18.5,
        "text-anchor": anchor,
        "aria-hidden": "true",
      })
      tagEl.textContent = nodeSims[i].tag || ""
      g.appendChild(tagEl)
      svgTagEls.push(tagEl)

      group.appendChild(g)
      return g
    })
    svg.appendChild(group)
    nodeSims.forEach((_, i) => syncNodeVisual(i))
  }

  function resizeCanvas() {
    const [vw, vh] = curView()
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1))
    const cw = Math.round(vw * dpr)
    const chPx = Math.round(vh * dpr)
    if (canvas.width !== cw) canvas.width = cw
    if (canvas.height !== chPx) canvas.height = chPx
    return dpr
  }

  function sweepStatus(text, instant) {
    cancelAnimationFrame(statusRaf)
    if (instant || reducedMotion()) {
      statLive.textContent = text
      return
    }
    const chars = Array.from(text)
    const prevLen = statLive.textContent.length
    const start = performance.now()
    const dur = Math.min(320, Math.max(180, chars.length * 4.5))
    const step = (now) => {
      const p = unit((now - start) / dur)
      const head = p * (chars.length + 6)
      let html = ""
      for (let i = 0; i < chars.length; i++) {
        const a = smooth01((head - i) / 5)
        if (a >= 0.99) {
          html += escapeHtml(chars[i])
        } else if (a > 0.04) {
          const glow = i >= head - 2 && i <= head + 1 && chars[i] !== " " ? " ic-sweep-hot" : ""
          html += `<span class="ic-ch${glow}" style="opacity:${a.toFixed(2)}">${escapeHtml(chars[i])}</span>`
        } else if (i < prevLen) {
          html += `<span class="ic-ch" style="opacity:0.08">${escapeHtml(chars[i])}</span>`
        }
      }
      statLive.innerHTML = html
      if (p < 1) statusRaf = requestAnimationFrame(step)
      else statLive.textContent = text
    }
    statusRaf = requestAnimationFrame(step)
  }

  function updateDiff(instant) {
    if (!renderDiff || !diffPages) return
    cancelAnimationFrame(diffRaf)
    const html = renderDiff(sel, mode)
    const nextEl = document.createElement("div")
    nextEl.className = "ic-diff-scene"
    nextEl.innerHTML = html
    const prevEl = currentDiffEl
    // Remove any orphaned scenes left by superseded rapid transitions
    Array.from(diffPages.children).forEach((child) => {
      if (child !== prevEl) child.remove()
    })
    currentDiffEl = nextEl
    diffPages.appendChild(nextEl)
    if (!prevEl || instant || reducedMotion()) {
      Array.from(diffPages.children).forEach((child) => {
        if (child !== nextEl) child.remove()
      })
      nextEl.style.opacity = "1"
      nextEl.style.transform = ""
      return
    }
    let px = 0
    let pv = 0
    let nx = 18
    let nv = 0
    let pa = 1
    let pav = 0
    let na = 0
    let nav = 0
    let last = performance.now()
    const tick = (now) => {
      const dt = clamp((now - last) / 1000, 0, 0.032)
      last = now
      const sPx = advance(px, pv, -18, dt, 0.28)
      const sPa = advance(pa, pav, 0, dt, 0.22)
      const sNx = advance(nx, nv, 0, dt, 0.3)
      const sNa = advance(na, nav, 1, dt, 0.28)
      px = sPx.x
      pv = sPx.v
      pa = sPa.x
      pav = sPa.v
      nx = sNx.x
      nv = sNx.v
      na = sNa.x
      nav = sNa.v
      prevEl.style.opacity = String(clamp(pa, 0, 1))
      prevEl.style.transform = `translate3d(${px.toFixed(2)}px,0,0)`
      nextEl.style.opacity = String(clamp(Math.max(0, na - 0.15) / 0.85, 0, 1))
      nextEl.style.transform = `translate3d(${nx.toFixed(2)}px,0,0)`
      if (Math.abs(na - 1) > 0.005 || Math.abs(nav) > 0.01 || Math.abs(nx) > 0.05) {
        diffRaf = requestAnimationFrame(tick)
      } else {
        prevEl.remove()
        nextEl.style.opacity = "1"
        nextEl.style.transform = ""
      }
    }
    prevEl.style.pointerEvents = "none"
    diffRaf = requestAnimationFrame(tick)
  }

  function paint() {
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const [vw, vh] = curView()
    const curves = curCurves()
    const pos = curPos()
    const ch = curCh()
    const dpr = canvas.width / vw
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, vw, vh)

    const key = `${narrow ? "n" : "w"}:${dpr}`
    const plate = (plates[key] ??= buildTrackPlate(curves, vw, vh, dpr))
    ctx.drawImage(plate, 0, 0, vw, vh)

    const wireScale = narrow ? 0.56 : 0.62
    const step = narrow ? 1.65 : 1.75

    // Settled grainy ink trails
    for (let i = 0; i < wires.length; i++) {
      const w = wires[i]
      if (w.lit <= 0.015 || w.reach <= 0.01) continue
      const curve = curves[i]
      drawComet(batch, curve, {
        s0: 0,
        s1: curve.len * unit(w.reach),
        seed: 20 + i * 3,
        power: w.lit * 0.82,
        rest: 1,
        headGain: 0.16 * w.reach,
        tint: w.tint,
        cold: w.cold,
        scale: wireScale * 0.78,
        step,
        tailLen: curve.len * 1.6 + 60,
      })
      if (w.reach > 0.92) {
        drawArrow(ctx, curve, w.tint, w.lit * smooth01((w.reach - 0.92) / 0.08) * 0.74)
      }
    }

    // Active & dissolving comets
    for (let i = 0; i < pulses.length; i++) {
      const p = pulses[i]
      const curve = curves[p.edge]
      const trail = clamp(curve.len * 0.58, 54, 128)
      const headExit = smooth01((curve.len - p.s + 14) / 22)
      const tailFade = smooth01((curve.len + trail - p.s) / (trail * 0.75))
      const live = p.dying ? 1 : tailFade
      drawComet(batch, curve, {
        s0: 0,
        s1: Math.min(curve.len + 2, p.s),
        seed: 70 + p.edge * 11,
        power: p.power * live,
        rest: 0,
        headGain: headExit * (1 - p.die),
        tint: p.tint,
        whiteHead: p.tint > 0.1 ? 26 : 0,
        cold: 0,
        scale: wireScale * 1.05,
        step,
        tailLen: trail,
        trail,
        die: p.die,
        dissolveAll: true,
        stretch: p.dying ? -0.15 * p.die : 0.65 * Math.exp(-p.s / 28),
      })
    }

    // Arrival bursts + springy directional micro-nudges
    for (let i = 0; i < nodeSims.length; i++) {
      const n = nodeSims[i]
      if (n.burst > 0 && n.burst < 1) {
        drawBurst(batch, n.burstX, n.burstY, {
          progress: n.burst,
          radius: 13 * wireScale * 1.45,
          red: n.burstRed,
          alpha: n.burstAlpha,
          seed: 101 + i * 5,
          count: 10,
        })
      }
      syncNodeVisual(i)
      const el = svgNodes[i]
      if (!el) continue
      const tx = n.dirX * n.bump
      const ty = n.dirY * n.bump
      if (Math.abs(tx) > 0.04 || Math.abs(ty) > 0.04) {
        const pt = pos[i]
        const cx = pt[2] ? pt[0] + nodeDefs[i].label.length * ch * 0.5 : pt[0]
        el.setAttribute("transform", `translate(${tx.toFixed(2)} ${ty.toFixed(2)})`)
        el.dataset.cx = String(cx)
      } else if (el.hasAttribute("transform")) {
        el.removeAttribute("transform")
      }
    }

    batch.flush(ctx)
  }

  function stepSim(now) {
    rafId = 0
    const dt = lastFrame ? clamp((now - lastFrame) / 1000, 0, 0.032) : 1 / 60
    lastFrame = now
    simTime += dt
    let busy = false
    const curves = curCurves()
    const [vw] = curView()

    for (let i = 0; i < wires.length; i++) {
      const w = wires[i]
      const curve = curves[i]
      if (w.launchAt >= 0 && simTime >= w.launchAt) {
        const kind = w.launchKind
        const [lit, tint, cold] = kindStyle(kind)
        const dur = wireDuration(curve)
        const over = Math.min(0.4, (simTime - w.launchAt) / dur)
        w.launchAt = -1
        w.toLit = lit
        w.toTint = tint
        w.toCold = cold
        if (w.lit < 0.36) {
          w.reach = over
          w.tint = tint
          w.cold = cold
        } else {
          w.reach = Math.max(w.reach, over)
        }
        pulses.push({
          edge: i,
          s: over * curve.len,
          dur,
          tint: kind === "recheck" || kind === "rerun" ? 0.96 : kind === "may" ? 0.36 : 0,
          power: kind === "recheck" || kind === "rerun" ? 1.05 : kind === "may" ? 0.8 : 0.72,
          die: 0,
          dying: false,
          tailReveal: true,
        })
        busy = true
      }

      const nLit = advance(w.lit, w.vLit, w.toLit, dt, w.toLit > w.lit ? 0.16 : 0.18)
      if (Math.abs(nLit.x - w.toLit) < 0.003 && Math.abs(nLit.v) < 0.02) {
        w.lit = w.toLit
        w.vLit = 0
      } else {
        w.lit = nLit.x
        w.vLit = nLit.v
      }
      const nTint = advance(w.tint, w.vTint, w.toTint, dt, 0.18)
      if (Math.abs(nTint.x - w.toTint) < 0.003 && Math.abs(nTint.v) < 0.02) {
        w.tint = w.toTint
        w.vTint = 0
      } else {
        w.tint = nTint.x
        w.vTint = nTint.v
      }
      const nCold = advance(w.cold, w.vCold, w.toCold, dt, 0.18)
      if (Math.abs(nCold.x - w.toCold) < 0.003 && Math.abs(nCold.v) < 0.02) {
        w.cold = w.toCold
        w.vCold = 0
      } else {
        w.cold = nCold.x
        w.vCold = nCold.v
      }

      if (w.launchAt >= 0 || w.lit !== w.toLit || w.tint !== w.toTint || w.cold !== w.toCold) busy = true
    }

    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i]
      const curve = curves[p.edge]
      const trail = clamp(curve.len * 0.58, 54, 128)
      if (p.dying) {
        p.die = Math.min(1, p.die + dt / 0.14)
        p.s += (curve.len / p.dur) * dt * (1 - p.die) * 0.25
        if (p.die >= 1) pulses.splice(i, 1)
        else busy = true
      } else {
        p.s += (curve.len / p.dur) * dt
        if (p.tailReveal) {
          const w = wires[p.edge]
          w.reach = Math.min(1, Math.max(w.reach, p.s / curve.len))
        }
        if (p.s >= curve.len + trail) pulses.splice(i, 1)
        else busy = true
      }
    }

    let bestTick = null
    for (let i = 0; i < nodeSims.length; i++) {
      const n = nodeSims[i]
      if (n.arriveAt >= 0 && simTime >= n.arriveAt) {
        n.arriveAt = -1
        n.state = n.next
        n.tag = n.nextTag
        if (n.next !== "idle" && n.next !== "edited") {
          n.burst = 0.001
          n.burstRed = n.next === "recheck" || n.next === "rerun" ? 0.94 : n.next === "may" ? 0.35 : 0
          n.burstAlpha = n.next === "recheck" || n.next === "rerun" ? 0.82 : n.next === "may" ? 0.45 : 0.34
          n.vBump = n.next === "recheck" || n.next === "rerun" ? 56 : 30
          const prio = TICK_PRIORITY[n.next] || 0
          if (!bestTick || prio > bestTick.prio) {
            bestTick = { kind: n.next, pan: ((n.burstX / vw) * 2 - 1) * 0.34, hop: n.hop, prio }
          }
        }
        busy = true
      }
      if (n.burst > 0 && n.burst < 1) {
        n.burst = Math.min(1, n.burst + dt / 0.21)
        if (n.burst < 1) busy = true
      }
      if (Math.abs(n.bump) > 0.04 || Math.abs(n.vBump) > 0.5) {
        const nb = advance(n.bump, n.vBump, 0, dt, 0.2)
        n.bump = nb.x
        n.vBump = nb.v
        busy = true
      } else {
        n.bump = 0
        n.vBump = 0
      }
      if (n.arriveAt >= 0) busy = true
    }

    if (bestTick) sfx.tick(bestTick.kind, bestTick.pan, 1 + bestTick.hop * 0.045, armed)
    if (!busy) armed = false

    paint()
    if (busy) rafId = requestAnimationFrame(stepSim)
    else lastFrame = 0
  }

  function wake() {
    if (!rafId) {
      lastFrame = 0
      rafId = requestAnimationFrame(stepSim)
    }
  }

  function trigger(animate) {
    const plan = analyze(sel, mode)
    const curves = curCurves()
    const pos = curPos()
    const status = formatStatus(sel, mode, plan)
    const tags = plan.tags || nodeDefs.map(() => "")

    syncTabs()
    svgNodes.forEach((el, i) => {
      if (!nodeDefs[i].interactive) return
      el.setAttribute("tabindex", i === sel ? "0" : "-1")
      el.setAttribute("aria-pressed", i === sel ? "true" : "false")
      const suffix = tags[i] ? `, ${tags[i]}` : ""
      el.setAttribute("aria-label", `${nodeDefs[i].label}, ${ARIA_STATE[plan.states[i]]}${suffix}`)
    })
    svg.setAttribute("aria-label", status)

    const still = !animate || !hasMounted || reducedMotion()
    hasMounted = true

    const arrive = new Array(nodeDefs.length).fill(Infinity)
    arrive[sel] = 0
    for (let pass = 0; pass < nodeDefs.length; pass++) {
      for (let i = 0; i < edges.length; i++) {
        const [a, b] = edges[i]
        if (arrive[a] < Infinity) {
          const hit = arrive[a] + (a === sel ? 0 : NODE_PAUSE) + wireDuration(curves[i])
          if (hit < arrive[b]) arrive[b] = hit
        }
      }
    }

    if (still) {
      pulses.length = 0
      plan.edges.forEach(({ kind }, i) => {
        const w = wires[i]
        const [lit, tint, cold] = kindStyle(kind)
        Object.assign(w, {
          lit,
          vLit: 0,
          toLit: lit,
          tint,
          vTint: 0,
          toTint: tint,
          cold,
          vCold: 0,
          toCold: cold,
          reach: 1,
          launchAt: -1,
          launchKind: kind,
        })
      })
      armed = false
      plan.states.forEach((state, i) => {
        Object.assign(nodeSims[i], {
          state,
          next: state,
          tag: tags[i] || "",
          nextTag: tags[i] || "",
          arriveAt: -1,
          hop: plan.dist[i],
          burst: 1,
          bump: 0,
          vBump: 0,
        })
      })
    } else {
      for (const p of pulses) {
        p.dying = true
        p.tailReveal = false
      }
      plan.edges.forEach(({ kind }, i) => {
        const w = wires[i]
        const [a] = edges[i]
        if (kind !== "idle") {
          w.launchAt = simTime + arrive[a] + (a === sel ? 0 : NODE_PAUSE)
          w.launchKind = kind
          w.toLit = 0
        } else {
          w.launchAt = -1
          w.launchKind = "idle"
          w.toLit = 0
        }
      })
      plan.states.forEach((state, i) => {
        const n = nodeSims[i]
        n.next = state
        n.nextTag = tags[i] || ""
        if (state === "edited" || state === "idle") {
          n.state = state
          n.tag = ""
          n.hop = plan.dist[i]
          n.arriveAt = -1
        } else {
          let incoming = -1
          let bestHit = Infinity
          for (let e = 0; e < edges.length; e++) {
            const [a, b] = edges[e]
            if (b === i && arrive[a] < Infinity) {
              const hit = arrive[a] + (a === sel ? 0 : NODE_PAUSE) + wireDuration(curves[e])
              if (hit < bestHit) {
                bestHit = hit
                incoming = e
              }
            }
          }
          const c = incoming >= 0 ? curves[incoming] : null
          n.hop = plan.dist[i]
          n.burstX = c ? c.ex : pos[i][0]
          n.burstY = c ? c.ey : pos[i][1]
          n.dirX = c ? c.txs[c.count - 1] : 1
          n.dirY = c ? c.tys[c.count - 1] : 0
          if (n.state === "edited" || n.state !== state || n.tag !== n.nextTag) {
            n.state = "idle"
            n.tag = ""
          }
          n.arriveAt = simTime + Math.max(0.015, arrive[i] - 0.015)
        }
      })
    }

    sweepStatus(status, still)
    updateDiff(still)
    paint()
    if (!still) wake()
    if (onChange) onChange({ selected: sel, mode, plan, status })
  }

  function arm() {
    if (!reducedMotion()) {
      sfx.unlock()
      armed = true
    }
  }

  function select(index, animate = true) {
    if (index < 0 || index >= nodeDefs.length || !nodeDefs[index].interactive) return
    sel = index
    trigger(animate)
  }

  function setMode(nextMode, animate = true) {
    if (!modes.some((m) => m.id === nextMode)) return
    mode = nextMode
    trigger(animate)
  }

  function replay() {
    arm()
    pulses.length = 0
    wires.forEach((w) => {
      w.lit = 0
      w.vLit = 0
      w.toLit = 0
      w.reach = 0
      w.launchAt = -1
    })
    nodeSims.forEach((n, i) => {
      if (i !== sel) {
        n.state = "idle"
        n.tag = ""
      }
    })
    trigger(true)
  }

  function setMuted(muted) {
    sfx.setMuted(muted)
    soundBtn.setAttribute("aria-pressed", muted ? "false" : "true")
    soundBtn.textContent = muted ? "sound off" : "sound on"
  }

  function onNodeKey(i, e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      arm()
      select(i, true)
      return
    }
    const nav = narrow ? navNarrow : navWide
    const interactiveCount = nodeDefs.filter((n) => n.interactive).length
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? interactiveCount - 1
          : nav[i]?.[e.key]
    if (next === undefined) return
    e.preventDefault()
    e.stopPropagation()
    arm()
    select(next, true)
    svgNodes[next]?.focus({ preventScroll: true })
  }

  replayBtn.addEventListener("click", replay)
  soundBtn.addEventListener("click", () => {
    const nextMuted = !sfx.isMuted()
    setMuted(nextMuted)
    if (!nextMuted) sfx.unlock()
  })

  function syncLayout(forceRebuild = false) {
    const width = container.getBoundingClientRect().width || stageEl.clientWidth || 728
    const nextNarrow = width < narrowBreakpoint
    if (!forceRebuild && nextNarrow === narrow && svgNodes.length > 0) return
    narrow = nextNarrow
    if (narrow) stageEl.setAttribute("data-narrow", "")
    else stageEl.removeAttribute("data-narrow")
    resizeCanvas()
    buildSvgNodes()
    trigger(false)
  }

  syncLayout(true)

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => syncLayout(false)) : null
  ro?.observe(container)

  return {
    select,
    setMode,
    replay,
    setMuted,
    destroy() {
      cancelAnimationFrame(rafId)
      cancelAnimationFrame(statusRaf)
      cancelAnimationFrame(diffRaf)
      ro?.disconnect()
      sfx.dispose()
      root.remove()
    },
  }
}
