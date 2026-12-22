import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { aiMarks } from '@/lib/ai-marks'
import { CELL, SKY_MARKS, STILL_AT, TURN, TURN_LENGTH, columnAlpha, skyLayout, tracePath, turnAt } from '@/lib/sky'

// The sky's maths (lib/sky.ts): whose turn it is, where a mark fits, and how
// little is painted over the text column.
describe('a mark’s turn', () => {
  it('goes loose, gathered, held, loose, then on to the next mark, and round again', () => {
    expect(turnAt(0)).toEqual({ mark: 0, gathered: 0 })
    expect(turnAt(TURN.wander + TURN.gather / 2).gathered).toBeCloseTo(0.5)
    expect(turnAt(STILL_AT)).toEqual({ mark: 0, gathered: 1 })
    expect(turnAt(TURN_LENGTH + STILL_AT).mark).toBe(1)
    expect(turnAt(TURN_LENGTH * SKY_MARKS.length).mark).toBe(0)
  })
  it('shows only marks that exist, Claude, OpenAI and n8n first', () => {
    expect(SKY_MARKS.slice(0, 3)).toEqual(['claude', 'openai', 'n8n'])
    for (const id of SKY_MARKS) expect(aiMarks[id].paths.length).toBeGreaterThan(0)
  })
})

describe('where a mark goes', () => {
  it.each([1280, 1440, 1920, 2560])('fits beside the column and inside the window at %ipx', (width) => {
    const l = skyLayout(width, 900, false)
    if (l.cells === 0) return
    expect(l.markX).toBeGreaterThanOrEqual(l.right + 16)
    expect(l.markX + l.cells * CELL).toBeLessThanOrEqual(width - 16)
  })
  it('has room on a laptop, and none on a phone or beside the wide column at 1440px', () => {
    expect(skyLayout(1440, 900, false).cells).toBeGreaterThan(30)
    expect(skyLayout(390, 844, false).cells).toBe(0)
    expect(skyLayout(1440, 900, true).cells).toBe(0)
  })
})

describe('paint over words', () => {
  it('is a trace over the column and full strength beside it', () => {
    expect(columnAlpha(500, 400, 900)).toBeLessThanOrEqual(0.1)
    expect(columnAlpha(300, 400, 900)).toBe(1)
    expect(columnAlpha(950, 400, 900)).toBe(1)
  })
  it('keeps the traces low on the plain, across the whole window', () => {
    for (const lane of [0, 1, 2]) {
      const cells = tracePath(lane, 1440)
      expect(Math.max(...cells.map((c) => c.y))).toBeLessThan(120)
      expect(Math.max(...cells.map((c) => c.x))).toBeGreaterThan(1400)
    }
  })
})

describe('the first load', () => {
  it('leaves the sky out: it is imported once the page is idle', () => {
    const src = readFileSync('components/sky.tsx', 'utf8')
    expect(src).toContain("import('@/lib/sky')")
    expect(src).toContain('requestIdleCallback')
    expect(src).not.toMatch(/import \{(?! type)[^}]*\} from '@\/lib\/sky'/)
  })
})
