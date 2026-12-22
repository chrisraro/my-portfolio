import { aiMarks, type AiMarkId } from '@/lib/ai-marks'

/** A tool's mark in the text colour. Decorative: its name is always beside it. */
export function AiMark({ id, className }: { id: AiMarkId; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" className={className}>
      {aiMarks[id].paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
