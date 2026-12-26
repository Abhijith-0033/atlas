import { describe, expect, it } from 'vitest'
import { addStroke, emptyHistory, redo, undo, widthFor, type Stroke } from './drawing'

const s = (n: number): Stroke => ({ tool: 'pen', color: '--ink', size: 5, points: [{ x: n, y: n, p: 0.5 }] })

describe('drawing history', () => {
  it('undoes and redoes strokes in order', () => {
    let h = addStroke(addStroke(emptyHistory(), s(1)), s(2))
    h = undo(h)
    expect(h.strokes).toHaveLength(1)
    h = redo(h)
    expect(h.strokes.map((x) => x.points[0]?.x)).toEqual([1, 2])
  })
  it('drops the redo trail when drawing again', () => {
    const h = addStroke(undo(addStroke(emptyHistory(), s(1))), s(2))
    expect(h.undone).toEqual([])
    expect(redo(h)).toBe(h)
  })
  it('ignores undo and redo on empty history', () => {
    const h = emptyHistory()
    expect(undo(h)).toBe(h)
    expect(redo(h)).toBe(h)
  })
  it('scales width by tool and pressure', () => {
    expect(widthFor('pen', 4, 0.5)).toBe(4)
    expect(widthFor('pen', 4, 1)).toBe(6)
    expect(widthFor('highlighter', 4, 0.5)).toBe(12)
    expect(widthFor('eraser', 4, 0.5)).toBe(8)
  })
})
