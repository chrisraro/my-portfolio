import { aiMarks, type AiMarkId } from '@/lib/ai-marks'

// The moving sky (components/sky.tsx): fireflies wander at the page's edges,
// gather into the mark of a tool Christian builds with, hold, and scatter;
// signals run along dotted traces over the plain. Everything is 4px squares in
// theme tokens, like the land. The maths up to startSky is pure and tested.
export const CELL = 4
export const SKY_MARKS: AiMarkId[] = ['claude', 'openai', 'n8n', 'mcp', 'groq', 'qwen', 'gemini']

/** Seconds in one mark's turn: wander, gather, hold, scatter. */
export const TURN = { wander: 3, gather: 2.2, hold: 4.6, scatter: 2 }
export const TURN_LENGTH = TURN.wander + TURN.gather + TURN.hold + TURN.scatter
/** The still that reduced motion gets: the first mark, held. */
export const STILL_AT = TURN.wander + TURN.gather + TURN.hold / 2

const WANDERERS = 34
// These never join a mark, so the sky is never empty while one is held.
const LOOSE = 12
const PANEL = 280
const FRAME = 1000 / 30

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => v * v * (3 - 2 * v)

/** A repeatable 0..1 value for a particle and a channel. */
export function seeded(i: number, channel: number): number {
  let h = Math.imul(i ^ (channel * 374761393), 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Which mark's turn it is, and how gathered the swarm is (0 loose, 1 the mark). */
export function turnAt(t: number): { mark: number; gathered: number } {
  const mark = Math.floor(t / TURN_LENGTH) % SKY_MARKS.length
  const s = t % TURN_LENGTH
  const gathering = clamp((s - TURN.wander) / TURN.gather)
  const scattering = clamp((s - TURN.wander - TURN.gather - TURN.hold) / TURN.scatter)
  return { mark, gathered: gathering - scattering }
}

/** Where the page's text column sits, and the room for a mark beside it. */
export function skyLayout(width: number, height: number, wide: boolean) {
  const panel = width >= 1024 ? PANEL : 0
  const column = Math.min(wide ? 1056 : 784, width - panel)
  const left = panel + (width - panel - column) / 2
  // The column's last 32px are its gutter: free of words.
  const right = left + column - 32
  const room = width - right - 48
  const cells = panel && room >= 96 ? Math.floor(Math.min(room, 260, height * 0.4) / CELL) : 0
  const size = cells * CELL
  return { panel, left, right, cells, markX: right + 24 + (room - size) / 2, markY: Math.max(56, height * 0.32 - size / 2) }
}

/** Paint over the text column is held to a trace, so nothing competes with a word. */
export function columnAlpha(x: number, left: number, right: number, over = 0.1): number {
  return x < left || x > right + 4 ? 1 : over
}

type Cells = { x: number; y: number }[]

/** A 24x24 mark as the cells of a `size` by `size` grid it covers. */
function markCells(id: AiMarkId, size: number): Cells {
  const canvas = document.createElement('canvas')
  // Four samples a cell each way, so thin strokes survive the grid.
  const fine = size * 4
  canvas.width = canvas.height = fine
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []
  ctx.scale(fine / 24, fine / 24)
  for (const d of aiMarks[id].paths) ctx.fill(new Path2D(d), 'evenodd')
  const { data } = ctx.getImageData(0, 0, fine, fine)
  const cells: Cells = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) sum += data[((y * 4 + j) * fine + x * 4 + i) * 4 + 3]
      if (sum / 16 > 118) cells.push({ x, y })
    }
  }
  // Shuffled, so a mark fills in all over rather than from the top.
  return cells
    .map((c, i) => ({ c, k: seeded(i, 9) }))
    .sort((a, b) => a.k - b.k)
    .map(({ c }) => c)
}

/** A dotted trace over the plain, stepping up and down like a circuit; y is up from the bottom. */
export function tracePath(lane: number, width: number): Cells {
  const cells: Cells = []
  const base = 18 + lane * 30
  let level = 0
  for (let x = 0, seg = 0; x < width; seg++) {
    const run = 14 + Math.floor(seeded(seg, 20 + lane) * 26)
    for (let k = 0; k < run && x < width; k++, x += CELL) cells.push({ x, y: base + level * CELL })
    const next = Math.floor(seeded(seg, 40 + lane) * 5)
    while (level !== next && x < width) {
      level += Math.sign(next - level)
      cells.push({ x: x - CELL, y: base + level * CELL })
    }
  }
  return cells
}

export interface SkyHandle {
  setWide: (wide: boolean) => void
  stop: () => void
}

/** Starts the sky on a canvas; it follows the theme, the pause switch and the window. */
export function startSky(canvas: HTMLCanvasElement, wide: boolean): SkyHandle {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { setWide: () => {}, stop: () => {} }
  const root = document.documentElement
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

  let isWide = wide
  let width = 0
  let height = 0
  let layout = skyLayout(0, 0, wide)
  let marks: Cells[] = []
  let traces: Cells[] = []
  // The traces' dots never move, so they are painted once per size and theme.
  const plain = document.createElement('canvas')
  let colors = { firefly: '', trace: '' }
  // A phone is all column: there the paint may show a little more.
  let over = 0.1
  let frame = 0
  let last = 0
  let time = 0
  const pointer = { x: -999, y: -999 }

  const readColors = () => {
    const css = getComputedStyle(root)
    colors = {
      firefly: `oklch(${css.getPropertyValue('--firefly').trim()})`,
      trace: `oklch(${css.getPropertyValue('--line-strong').trim()})`,
    }
  }
  const paintPlain = () => {
    plain.width = width
    plain.height = 140
    const p = plain.getContext('2d')
    if (!p) return
    p.fillStyle = colors.trace
    for (const cells of traces) {
      for (let i = 0; i < cells.length; i += 3) {
        const { x, y } = cells[i]
        if (x < layout.panel) continue
        p.globalAlpha = 0.55 * columnAlpha(x, layout.left, layout.right, over)
        p.fillRect(x, plain.height - y, CELL, CELL)
      }
    }
  }
  const measure = () => {
    width = canvas.width = window.innerWidth
    height = canvas.height = window.innerHeight
    over = width < 1024 ? 0.24 : 0.1
    const { cells } = layout
    layout = skyLayout(width, height, isWide)
    if (layout.cells !== cells) marks = layout.cells ? SKY_MARKS.map((id) => markCells(id, layout.cells)) : []
    traces = [0, 1, 2].map((lane) => tracePath(lane, width))
    paintPlain()
  }

  const dot = (x: number, y: number, alpha: number) => {
    const px = Math.round(x / 2) * 2
    if (px < layout.panel || alpha <= 0.02) return
    ctx.globalAlpha = Math.min(1, alpha) * columnAlpha(px, layout.left, layout.right, over)
    ctx.fillRect(px, Math.round(y / 2) * 2, CELL, CELL)
  }

  // A loose firefly's place: a slow drift around a home in the open sky. Most
  // keep to the open edges beside the column.
  const wander = (i: number, t: number) => {
    const home = seeded(i, 1)
    const side = seeded(i, 2)
    const x =
      side < 0.45
        ? layout.right + home * (width - layout.right)
        : side < 0.75
          ? layout.panel + home * (layout.left - layout.panel)
          : layout.panel + home * (width - layout.panel)
    const a = seeded(i, 3) * Math.PI * 2
    return {
      x: x + Math.sin(t * (0.16 + seeded(i, 4) * 0.2) + a) * 46 + Math.sin(t * 0.61 + a * 2) * 9,
      y: height * (0.06 + seeded(i, 5) * 0.72) + Math.cos(t * (0.2 + seeded(i, 6) * 0.2) + a) * 34,
    }
  }

  const drawSignals = (t: number) => {
    ctx.globalAlpha = 1
    ctx.drawImage(plain, 0, height - plain.height)
    ctx.fillStyle = colors.firefly
    traces.forEach((cells, lane) => {
      const count = Math.max(2, Math.round(width / 480))
      for (let p = 0; p < count; p++) {
        const start = ((p + seeded(p, 60 + lane) * 0.6) / count) * cells.length
        const at = Math.floor((t * (15 + lane * 5) + start) % cells.length)
        // The middle trace runs the other way.
        const step = lane === 1 ? 1 : -1
        const head = lane === 1 ? cells.length - 1 - at : at
        for (let k = 0; k < 7; k++) {
          const c = cells[head + step * k]
          if (c) dot(c.x, height - c.y, 0.95 - k * 0.13)
        }
      }
    })
  }

  const drawFireflies = (t: number) => {
    ctx.fillStyle = colors.firefly
    const { mark, gathered } = turnAt(t)
    const target = marks[mark] ?? []
    const total = Math.max(WANDERERS, target.length + LOOSE)
    for (let i = 0; i < total; i++) {
      const loose = wander(i % WANDERERS, t + Math.floor(i / WANDERERS) * 0.35)
      const glow = 0.45 + 0.45 * Math.sin(t * (1 + seeded(i, 7)) + seeded(i, 8) * Math.PI * 2)
      const cell = i < LOOSE ? undefined : target[i - LOOSE]
      if (!cell) {
        // Only the first few dozen ever show loose.
        if (i < WANDERERS) dot(loose.x, loose.y, glow)
        continue
      }
      // Each firefly leaves a little after the one before it, on a bowed path.
      const g = ease(clamp(gathered * 1.5 - seeded(i, 10) * 0.5))
      let x = loose.x + (layout.markX + cell.x * CELL - loose.x) * g
      let y = loose.y + (layout.markY + cell.y * CELL - loose.y) * g + Math.sin(g * Math.PI) * (seeded(i, 11) - 0.5) * 140
      // They keep clear of the pointer.
      const dx = x - pointer.x
      const dy = y - pointer.y
      const near = Math.hypot(dx, dy)
      if (near < 56 && near > 0) {
        x += (dx / near) * (56 - near) * 0.6
        y += (dy / near) * (56 - near) * 0.6
      }
      const shimmer = 0.86 + 0.12 * Math.sin(t * 1.8 + seeded(i, 12) * Math.PI * 2)
      const rest = i < WANDERERS ? glow : 0
      dot(x, y, rest + (shimmer - rest) * g)
    }
  }

  const draw = (t: number) => {
    ctx.clearRect(0, 0, width, height)
    drawSignals(t)
    drawFireflies(t)
    ctx.globalAlpha = 1
  }

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    if (now - last < FRAME - 2) return
    // A tab that slept does not jump ahead.
    time += Math.min(now - last, 100) / 1000
    last = now
    draw(time)
  }
  // Runs, or rests on one drawn frame.
  const update = () => {
    cancelAnimationFrame(frame)
    if (document.hidden) return
    if (reduced.matches || root.dataset.motion === 'paused') {
      draw(reduced.matches || time === 0 ? STILL_AT : time)
      return
    }
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  const onResize = () => {
    measure()
    update()
  }
  const onPointer = (e: PointerEvent) => {
    pointer.x = e.clientX
    pointer.y = e.clientY
  }

  const observer = new MutationObserver(() => {
    readColors()
    paintPlain()
    update()
  })
  observer.observe(root, { attributes: true, attributeFilter: ['class', 'data-motion'] })
  window.addEventListener('resize', onResize)
  window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', update)
  reduced.addEventListener('change', update)
  readColors()
  onResize()

  return {
    setWide: (next) => {
      if (next === isWide) return
      isWide = next
      onResize()
    },
    stop: () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', update)
      reduced.removeEventListener('change', update)
    },
  }
}
