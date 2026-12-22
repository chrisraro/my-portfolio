import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseCssRules } from '@/tests/helpers/css-rules'

// The scene (components/scene.tsx) is the land fixed behind every page. Its
// one scroll-follow is first light: .scene-dawn rises with the page on the root
// scroll timeline. Stars, mist, the sky's canvas and the AI workbench run for as
// long as the page is open, so each one answers the pause switch (WCAG 2.2.2).
const css = readFileSync('app/globals.css', 'utf8')
const rules = parseCssRules(css)
const NO_PREF = '@media (prefers-reduced-motion: no-preference)'

describe('first light', () => {
  const dawn = rules.filter((r) => r.selector === '.scene-dawn' && /animation/.test(r.body))

  it('follows the root scroll once, linearly, in one rule', () => {
    expect(dawn).toHaveLength(1)
    expect(dawn[0].body).toMatch(/animation:\s*first-light linear both/)
    expect(dawn[0].body).toMatch(/animation-timeline:\s*scroll\(root block\)/)
  })

  it('sits inside both gates: scroll-timeline support and no-preference', () => {
    const at = dawn[0].ancestors.join(' | ')
    expect(at).toContain('animation-timeline: scroll()')
    expect(dawn[0].ancestors).toContain(NO_PREF)
  })

  it('rises from below the summit by transform; its opacity swell is on the decorative layer only', () => {
    const keys = rules.filter((r) => r.ancestors.some((a) => a === '@keyframes first-light'))
    expect(keys.map((k) => k.selector)).toEqual(['from', 'to'])
    expect(keys[0].body).toMatch(/transform:\s*translateY\(\d+px\)/)
    expect(keys[1].body).toMatch(/transform:\s*none/)
    // The layer is aria-hidden paint; no text sits on it unscrimmed.
    const scene = readFileSync('components/scene.tsx', 'utf8')
    expect(scene).toContain('aria-hidden')
  })

  it('is at rest, up, under reduced motion', () => {
    const reduce = rules.find((r) => r.ancestors.includes('@media (prefers-reduced-motion: reduce)') && r.selector.includes('.scene-dawn'))
    expect(reduce?.body).toMatch(/animation:\s*none/)
    expect(reduce?.body).toMatch(/opacity:\s*1/)
  })

  it('is the only thing in the stylesheet that follows the page scroll', () => {
    const users = rules.filter((r) => /animation-timeline:\s*scroll\(/.test(r.body))
    expect(users.map((r) => r.selector)).toEqual(['.scene-dawn'])
  })
})

describe('endless motion', () => {
  const endless = rules.filter((r) => /animation:[^;]*\binfinite\b/.test(r.body))
  const selectors = endless.flatMap((r) => r.selector.split(',').map((s) => s.trim()))

  it('is the stars, the mist and the workbench, plus the chat’s typing dots while a reply loads', () => {
    expect(selectors.sort()).toEqual(
      ['.bench__signal', '.bench__tile::after', '.scene-mist', '.scene-stars::after', '.scene-stars::before', '.typing-dot'].sort(),
    )
  })

  it('runs only under no-preference', () => {
    for (const r of endless) if (r.selector !== '.typing-dot') expect(r.ancestors, r.selector).toContain(NO_PREF)
  })

  it('stops, all of it, at the panel’s switch', () => {
    const held = css.match(/\[data-motion='paused'\][\s\S]*?animation-play-state: paused; \}\s*(?=@media)/)?.[0] ?? ''
    expect(held).toContain(':is(.scene-mist, .bench__signal)')
    expect(held).toContain(':is(.scene-stars, .bench__tile)::after')
    expect(held).toContain('.scene-stars::before')
    expect(readFileSync('lib/sky.ts', 'utf8')).toContain("root.dataset.motion === 'paused'")
    const panel = readFileSync('components/site-legend.tsx', 'utf8')
    // In the panel and in the phone menu.
    expect(panel.match(/onClick=\{switchMotion\}/g)).toHaveLength(2)
    expect(panel).toContain('Pause background motion')
  })

  it('moves by transform and opacity only', () => {
    for (const name of ['twinkle', 'drift', 'bench-signal', 'bench-light']) {
      const keys = rules.filter((r) => r.ancestors.includes(`@keyframes ${name}`))
      expect(keys.length, name).toBeGreaterThan(0)
      for (const k of keys) expect(k.body.replace(/(transform|opacity):[^;]*;?/g, '').trim(), name).toBe('')
    }
  })
})
