/**
 * ShoeViewer -- the 360 degree product viewer from reference 2.
 *
 * Drag the shoe to spin it, use the arrows to step 45 degrees at a time, or
 * turn on auto-spin. Clicking a part of the shoe selects that part in the
 * colourway customiser, so the model doubles as the control surface.
 */

import { useState } from 'react'
import { useShoeScene } from './useShoeScene'

export default function ShoeViewer({ colors, mid = false, onPickPart = null, watermark = '' }) {
  const [autoRotate, setAutoRotate] = useState(false)
  const [hintVisible, setHintVisible] = useState(true)

  const { mountRef, spinBy, resetView } = useShoeScene({
    colors,
    mid,
    autoRotate,
    interactive: true,
    float: false,
    onPickPart,
  })

  function handleFirstInteraction() {
    if (hintVisible) setHintVisible(false)
  }

  return (
    <div className="stage" onPointerDown={handleFirstInteraction}>
      {watermark && (
        <div className="stage-type" aria-hidden="true">
          <span>{watermark}</span>
        </div>
      )}

      <div className="stage-canvas" ref={mountRef} />

      <div className="drag-hint" style={{ opacity: hintVisible ? 1 : 0 }}>
        Drag to spin &middot; click a panel to recolour
      </div>

      <div className="stage-tools">
        <button type="button" className={`icon-button ${autoRotate ? 'on' : ''}`}
                onClick={() => setAutoRotate((on) => !on)}
                title={autoRotate ? 'Stop auto-spin' : 'Start auto-spin'}
                aria-pressed={autoRotate}>
          {autoRotate ? '⏸' : '▶'}
        </button>
        <button type="button" className="icon-button" onClick={resetView}
                title="Reset the view">{'↺'}</button>
      </div>

      <div className="spin-control">
        <button type="button" onClick={() => spinBy(-45)} aria-label="Rotate left">
          {'‹'}
        </button>
        <span className="label">360&deg;</span>
        <button type="button" onClick={() => spinBy(45)} aria-label="Rotate right">
          {'›'}
        </button>
      </div>
    </div>
  )
}
