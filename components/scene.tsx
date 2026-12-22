import { Sky } from '@/components/sky'

/**
 * The land behind every page: Mount Isarog over the Naga plain, fixed to the
 * window, drawn by scripts/build-scene.mjs as one-bit masks that theme tokens
 * colour (.scene-* in app/globals.css). Stars twinkle over it, mist drifts
 * across the mountain, and first light rises behind the summit between the top
 * of a page and its end. A scrim under the reading column keeps every word on
 * near-flat colour; the fireflies and signals (Sky) hold back over the column
 * themselves. Decorative.
 */
export function Scene() {
  return (
    <div aria-hidden="true" className="scene">
      <span className="scene-stars" />
      <span className="scene-layer scene-dawn" />
      <span className="scene-layer scene-far" />
      <span className="scene-mist" />
      <span className="scene-layer scene-near" />
      <span className="scene-layer scene-lit" />
      <span className="scene-scrim" />
      <Sky />
    </div>
  )
}
