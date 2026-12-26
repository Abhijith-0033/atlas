import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { addStroke, emptyHistory, redo, undo, widthFor, type History, type Stroke, type Tool } from '@/domain/notes/drawing'
import { useConfirm } from '@/shared/ui/ConfirmDialog'

const W = 1000
const H = 625
const SIZES = [
  { label: 'Fine', value: 2 },
  { label: 'Medium', value: 5 },
  { label: 'Bold', value: 10 },
]
const COLORS = [
  { label: 'Ink', v: '--ink' },
  { label: 'Blue', v: '--accent' },
  { label: 'Red', v: '--danger' },
  { label: 'Amber', v: '--warn' },
]
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

function paintSegment(ctx: CanvasRenderingContext2D, s: Stroke, a: { x: number; y: number }, b: { x: number; y: number; p: number }) {
  ctx.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over'
  ctx.globalAlpha = s.tool === 'highlighter' ? 0.35 : 1
  ctx.strokeStyle = s.tool === 'eraser' ? 'black' : css(s.color)
  ctx.lineWidth = widthFor(s.tool, s.size, b.p)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.stroke()
}

function paintAll(ctx: CanvasRenderingContext2D, strokes: Stroke[]) {
  ctx.clearRect(0, 0, W, H)
  for (const s of strokes) {
    const [first, ...rest] = s.points
    if (!first) continue
    if (rest.length === 0) paintSegment(ctx, s, first, first) // a tap draws a dot
    let prev = first
    for (const p of rest) {
      paintSegment(ctx, s, prev, p)
      prev = p
    }
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

interface Props {
  onSave: (png: Blob) => Promise<void>
  onCancel: () => void
}

/** Freehand drawing for touch, stylus and mouse. Saves a PNG. Drawing needs a pointing device; it is not keyboard operable. */
export function DrawingCanvas({ onSave, onCancel }: Props) {
  const confirm = useConfirm()
  const canvas = useRef<HTMLCanvasElement>(null)
  const live = useRef<Stroke | null>(null)
  const [history, setHistory] = useState<History>(emptyHistory())
  const [tool, setTool] = useState<Tool>('pen')
  const [color, setColor] = useState(COLORS[0]!.v)
  const [size, setSize] = useState(SIZES[1]!.value)
  const [busy, setBusy] = useState(false)

  const ctx = useCallback(() => canvas.current?.getContext('2d') ?? null, [])
  useEffect(() => {
    const c = ctx()
    if (c) paintAll(c, history.strokes)
  }, [history, ctx])

  const at = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height, p: e.pressure || 0.5 }
  }
  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    live.current = { tool, color, size, points: [at(e)] }
  }
  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const s = live.current,
      c = ctx()
    if (!s || !c) return
    const next = at(e),
      prev = s.points[s.points.length - 1]!
    s.points.push(next)
    paintSegment(c, s, prev, next)
  }
  const up = () => {
    const s = live.current
    live.current = null
    if (s) setHistory((h) => addStroke(h, s))
  }
  const clear = async () => {
    if (history.strokes.length && (await confirm({ intent: 'discardChanges', entity: 'drawing' }))) setHistory(emptyHistory())
  }
  const save = async () => {
    const src = canvas.current
    if (!src || history.strokes.length === 0) return
    setBusy(true)
    const out = document.createElement('canvas')
    out.width = W
    out.height = H
    const c = out.getContext('2d')!
    c.fillStyle = css('--surface') // opaque background so the image reads in any theme
    c.fillRect(0, 0, W, H)
    c.drawImage(src, 0, 0)
    const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'))
    if (blob) await onSave(blob)
    setBusy(false)
  }

  return (
    <div className="draw">
      <div className="draw-tools" role="toolbar" aria-label="Drawing tools">
        {(['pen', 'highlighter', 'eraser'] as Tool[]).map((t) => (
          <button key={t} type="button" className="tool" aria-pressed={tool === t} onClick={() => setTool(t)}>
            {t[0]!.toUpperCase() + t.slice(1)}
          </button>
        ))}
        <span className="sep" aria-hidden="true" />
        {SIZES.map((s) => (
          <button key={s.label} type="button" className="tool" aria-pressed={size === s.value} onClick={() => setSize(s.value)}>
            {s.label}
          </button>
        ))}
        <span className="sep" aria-hidden="true" />
        {COLORS.map((c) => (
          <button
            key={c.v}
            type="button"
            className="swatch"
            aria-label={c.label}
            aria-pressed={color === c.v}
            disabled={tool === 'eraser'}
            style={{ background: `var(${c.v})` }}
            onClick={() => setColor(c.v)}
          />
        ))}
      </div>
      <canvas
        ref={canvas}
        width={W}
        height={H}
        className="draw-surface"
        role="img"
        aria-label="Drawing area"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <div className="bar" style={{ margin: 0 }}>
        <button type="button" className="btn" disabled={history.strokes.length === 0} onClick={() => setHistory(undo(history))}>
          Undo
        </button>
        <button type="button" className="btn" disabled={history.undone.length === 0} onClick={() => setHistory(redo(history))}>
          Redo
        </button>
        <button type="button" className="btn" disabled={history.strokes.length === 0} onClick={() => void clear()}>
          Clear
        </button>
        <button type="button" className="btn primary" disabled={busy || history.strokes.length === 0} onClick={() => void save()}>
          Save drawing
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Close
        </button>
      </div>
    </div>
  )
}
