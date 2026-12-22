'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import type { SkyHandle } from '@/lib/sky'

/**
 * The moving part of the scene, one canvas: fireflies that gather into the
 * marks of the AI tools Christian builds with, and signals over the plain
 * (lib/sky.ts, loaded once the page is idle). The panel's switch pauses it;
 * under reduced motion it is a single still.
 */
export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null)
  const sky = useRef<SkyHandle | null>(null)
  // /projects and its pages use the wide column (SECTION_WIDE).
  const wide = (usePathname() ?? '').startsWith('/projects')
  const wideNow = useRef(wide)

  useEffect(() => {
    wideNow.current = wide
    sky.current?.setWide(wide)
  }, [wide])

  useEffect(() => {
    let gone = false
    const start = () => {
      import('@/lib/sky').then(({ startSky }) => {
        if (!gone && ref.current) sky.current = startSky(ref.current, wideNow.current)
      })
    }
    // Safari has no requestIdleCallback.
    const idle = typeof window.requestIdleCallback === 'function'
    const id = idle ? window.requestIdleCallback(start, { timeout: 2000 }) : window.setTimeout(start, 600)
    return () => {
      gone = true
      if (idle) window.cancelIdleCallback(id)
      else window.clearTimeout(id)
      sky.current?.stop()
      sky.current = null
    }
  }, [])

  return <canvas ref={ref} className="scene-sky" />
}
