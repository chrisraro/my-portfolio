import { Fragment, type CSSProperties } from 'react'
import { BrainCircuit, CheckCheck, Globe, LayoutDashboard, MessageCircle, MessageSquare, type LucideIcon } from 'lucide-react'
import { AiMark } from '@/components/ui/ai-mark'
import { SECTION } from '@/components/ui/grid'
import { ListHeading } from '@/components/ui/section-heading'
import { TrailLink } from '@/components/ui/trail-link'
import { sectionContent, servicePages } from '@/lib/data'
import { cn } from '@/lib/utils'
import type { AiFlowIcon, AiFlowNode } from '@/types'

const ICONS: Record<AiFlowIcon, LucideIcon> = {
  llm: BrainCircuit,
  dashboard: LayoutDashboard,
  question: MessageCircle,
  answer: MessageSquare,
  checks: CheckCheck,
  site: Globe,
}

function FlowNode({ node, step }: { node: AiFlowNode; step: number }) {
  const Icon = node.icon && ICONS[node.icon]
  const marks = node.marks ?? []
  const several = marks.length > 1
  return (
    <li className="bench__node" style={{ '--step': step } as CSSProperties}>
      <span className={cn('bench__tile', several && 'bench__tile--wide')}>
        {marks.map((id) => (
          <AiMark key={id} id={id} className={several ? 'h-5 w-5' : 'h-7 w-7'} />
        ))}
        {Icon && <Icon aria-hidden="true" className="h-6 w-6" />}
      </span>
      <span className="bench__label">{node.label}</span>
    </li>
  )
}

/**
 * The AI work as running workflows, on a dotted canvas like an n8n editor's:
 * one lane a flow, a signal travelling from node to node (.bench in
 * globals.css, paused by the panel's switch and at rest off screen). `link` is off on the AI
 * automation page, which is where the link goes.
 */
export function AiWorkbench({ link = true }: { link?: boolean }) {
  const { ai } = sectionContent
  const service = servicePages.find((s) => s.slug === 'ai-automation')

  return (
    <section id="ai" aria-labelledby="ai-title" className={cn(SECTION, link && 'pt-24')}>
      <ListHeading id="ai-title" title={ai.title} count={ai.flows.length} />
      <ul className="bench defer-render mt-5">
        {ai.flows.map((flow, lane) => (
          <li key={flow.title} className="bench__lane" style={{ '--lane': lane } as CSSProperties}>
            <div className="bench__copy">
              <h3 className="text-row text-ink">{flow.title}</h3>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-strong">{flow.body}</p>
            </div>
            <ol className="bench__flow">
              {flow.nodes.map((node, i) => (
                <Fragment key={node.label}>
                  {i > 0 && (
                    <li aria-hidden="true" className="bench__wire" style={{ '--step': i - 1 } as CSSProperties}>
                      <span className="bench__signal" />
                    </li>
                  )}
                  <FlowNode node={node} step={i} />
                </Fragment>
              ))}
            </ol>
          </li>
        ))}
        <li className="bench__also">
          <span className="text-muted">{ai.also.label}</span>
          {ai.also.tools.map((tool) => (
            <span key={tool.name} className="inline-flex items-center gap-2 text-ink">
              {tool.mark && <AiMark id={tool.mark} className="h-5 w-5" />}
              {tool.markFile && <span aria-hidden="true" className="bench__mark" style={{ '--mark': `url('${tool.markFile}')` } as CSSProperties} />}
              {tool.name}
            </span>
          ))}
        </li>
      </ul>
      {link && service && (
        <div className="mt-4">
          <TrailLink href={`/services/${service.slug}`} text={service.name} />
        </div>
      )}
    </section>
  )
}
