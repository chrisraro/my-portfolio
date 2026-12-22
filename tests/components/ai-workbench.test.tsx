import { existsSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AiWorkbench } from '@/components/sections/ai-workbench'
import { aiMarks } from '@/lib/ai-marks'
import { experience, sectionContent, skills } from '@/lib/data'

// The AI workbench claims only what the rest of the data already states.
const html = renderToStaticMarkup(<AiWorkbench />)
const { flows } = sectionContent.ai

describe('the AI workbench', () => {
  it('draws every flow as an ordered list of named nodes, its wires hidden from assistive technology', () => {
    expect(html.match(/<ol /g)).toHaveLength(flows.length)
    for (const f of flows) {
      expect(html).toContain(`<h3 class="text-row text-ink">${f.title}</h3>`)
      for (const n of f.nodes) expect(html, n.label).toContain(`<span class="bench__label">${n.label}</span>`)
    }
    const wires = html.match(/<li [^>]*bench__wire/g) ?? []
    expect(wires).toHaveLength(flows.reduce((n, f) => n + f.nodes.length - 1, 0))
    for (const w of wires) expect(w).toContain('aria-hidden="true"')
  })

  it('shows Claude, OpenAI, n8n, MCP, Groq and Qwen, each with its name in words', () => {
    const used = flows.flatMap((f) => f.nodes.flatMap((n) => n.marks ?? []))
    for (const id of ['claude', 'openai', 'n8n', 'mcp', 'groq', 'qwen'] as const) {
      expect(used, id).toContain(id)
      expect(html, id).toContain(aiMarks[id].paths[0])
    }
    const words = flows.map((f) => `${f.body} ${f.nodes.map((n) => n.label).join(' ')}`).join(' ')
    for (const name of ['Claude Code', 'OpenAI', 'Codex', 'Qwen Code', 'n8n', 'MCP', 'Groq']) expect(words).toContain(name)
  })

  it('claims only tools the stack or the work history names', () => {
    const known = [...skills.map((s) => s.name), ...experience.flatMap((e) => e.responsibilities)].join(' ')
    for (const name of ['Claude Code', 'Codex', 'Qwen Code', 'n8n', 'Groq', 'MCP', 'Google Workspace', 'WordPress']) expect(known, name).toContain(name)
  })

  it('lists the tools outside the flows, each one in the stack', () => {
    for (const t of sectionContent.ai.also.tools) {
      expect(html).toContain(t.name)
      expect(skills.map((s) => s.name)).toContain(t.name)
      if (t.markFile) expect(existsSync(`public${t.markFile}`)).toBe(true)
    }
  })

  it('links to the AI automation service, except on that page', () => {
    expect(html).toContain('href="/services/ai-automation"')
    expect(renderToStaticMarkup(<AiWorkbench link={false} />)).not.toContain('<a ')
  })
})
