export type Cell = string | number | null | undefined

/** RFC 4180 quoting, plus a leading apostrophe on cells a spreadsheet could execute as a formula. */
export function toCsv(rows: Cell[][]): string {
  const cell = (c: Cell) => {
    let v = c === null || c === undefined ? '' : String(c)
    if (/^[=+\-@\t\r]/.test(v) && !(typeof c === 'number')) v = `'${v}`
    return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n')
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}

export const downloadText = (filename: string, text: string, mime = 'text/csv;charset=utf-8') =>
  downloadBlob(filename, new Blob([text], { type: mime }))
