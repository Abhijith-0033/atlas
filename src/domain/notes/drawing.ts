export type Tool = 'pen' | 'highlighter' | 'eraser'
export interface Point {
  x: number
  y: number
  p: number
}
/** `color` is a CSS variable name (for example --ink) so strokes follow the theme tokens. */
export interface Stroke {
  tool: Tool
  color: string
  size: number
  points: Point[]
}
export interface History {
  strokes: Stroke[]
  undone: Stroke[]
}

export const emptyHistory = (): History => ({ strokes: [], undone: [] })
export const addStroke = (h: History, s: Stroke): History => ({ strokes: [...h.strokes, s], undone: [] }) // a new stroke ends the redo trail
export const undo = (h: History): History =>
  h.strokes.length ? { strokes: h.strokes.slice(0, -1), undone: [...h.undone, h.strokes[h.strokes.length - 1]!] } : h
export const redo = (h: History): History =>
  h.undone.length ? { strokes: [...h.strokes, h.undone[h.undone.length - 1]!], undone: h.undone.slice(0, -1) } : h

/** Line width for one segment. Stylus pressure varies the pen; mouse and touch report a constant 0.5. */
export function widthFor(tool: Tool, size: number, pressure: number): number {
  if (tool === 'highlighter') return size * 3
  if (tool === 'eraser') return size * 2
  return size * (0.5 + Math.min(1, Math.max(0, pressure)))
}
