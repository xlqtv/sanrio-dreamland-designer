import { useId } from 'react'
import { Check, ImagePlus, RotateCcw, X } from 'lucide-react'
import { cornerBounds, defaultAlignment, moveCorners, resizeCorners, type ScreenshotAlignment } from './calibration'

function PercentField({ label, value, update }: { label: string; value: number; update: (value: number) => void }) {
  const id = useId()
  const percent = Math.round(value * 100)
  return <label htmlFor={id}>
    <span>{label}</span>
    <span className="alignment-number">
      <input key={percent} id={id} type="number" step="1" defaultValue={percent}
        onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }}
        onBlur={event => {
          const entered = event.currentTarget.valueAsNumber
          if (Number.isFinite(entered)) update(entered / 100)
          event.currentTarget.value = String(percent)
        }} />
      <span aria-hidden="true">%</span>
    </span>
  </label>
}

export function ScreenshotControls({ alignment, onChange, onReplace, onRemove, onClose }: {
  alignment: ScreenshotAlignment
  onChange: (value: ScreenshotAlignment) => void
  onReplace: () => void
  onRemove: () => void
  onClose: () => void
}) {
  const { corners, opacity } = alignment
  const { width, height, centerX, centerY } = cornerBounds(corners)
  const withCorners = (next: ScreenshotAlignment['corners']) => {
    if (corners !== next) onChange({ ...alignment, corners: next })
  }
  return <section className="screenshot-controls" aria-label="Screenshot alignment">
    <header>
      <div><h3>Align the placement grid</h3><p>Drag the numbered corners to match the ground grid. Drag inside to move it.</p></div>
      <button className="button primary small" onClick={onClose}><Check size={16} /> Done</button>
    </header>
    <div className="alignment-values">
      <PercentField label="Grid width" value={width} update={value => withCorners(resizeCorners(corners, 'x', value))} />
      <PercentField label="Grid height" value={height} update={value => withCorners(resizeCorners(corners, 'y', value))} />
      <PercentField label="Center X" value={centerX} update={value => withCorners(moveCorners(corners, value - centerX, 0))} />
      <PercentField label="Center Y" value={centerY} update={value => withCorners(moveCorners(corners, 0, value - centerY))} />
      <PercentField label="Grid opacity" value={opacity} update={value => onChange({ ...alignment, opacity: Math.min(1, Math.max(0, value)) })} />
    </div>
    <div className="alignment-actions">
      <button className="button small" onClick={() => onChange(defaultAlignment())}><RotateCcw size={14} /> Reset alignment</button>
      <button className="button small" onClick={onReplace}><ImagePlus size={14} /> Replace screenshot</button>
      <button className="button small" onClick={onRemove}><X size={14} /> Remove screenshot</button>
    </div>
  </section>
}
