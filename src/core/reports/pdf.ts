import { formatChange, type Report } from '@/domain/reports/report'

const MARGIN = 40,
  PAGE_W = 595,
  PAGE_H = 842

/** Plain A4 PDF built in the browser from a Report. The PDF library loads only when a report is downloaded. Text uses a standard Latin font, so non-Latin names may not render. */
export async function renderReportPdf(r: Report): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const range = r.range.from === r.range.to ? r.range.from : `${r.range.from} to ${r.range.to}`
  doc.setProperties({ title: `${r.title}, ${range}`, creator: 'Atlas' })
  let y = MARGIN
  const ensure = (h: number) => {
    if (y + h > PAGE_H - MARGIN) {
      doc.addPage()
      y = MARGIN
    }
  }
  const line = (s: string, size: number, bold = false, gap = 5) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    for (const l of doc.splitTextToSize(s, PAGE_W - 2 * MARGIN) as string[]) {
      ensure(size + gap)
      y += size
      doc.text(l, MARGIN, y)
      y += gap
    }
  }
  const row = (cells: string[], xs: number[], bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(10)
    ensure(16)
    y += 11
    cells.forEach((c, i) => {
      const w = (xs[i + 1] ?? PAGE_W - MARGIN) - xs[i]! - 6
      doc.text((doc.splitTextToSize(c, w) as string[])[0] ?? '', xs[i]!, y)
    })
    y += 5
  }

  line(r.title, 20, true, 8)
  line(range, 11)
  line(
    `Compared with ${r.prevRange.from === r.prevRange.to ? r.prevRange.from : `${r.prevRange.from} to ${r.prevRange.to}`}`,
    10,
    false,
    14,
  )
  line('Summary', 13, true, 6)
  const mx = [MARGIN, MARGIN + 230, MARGIN + 330, MARGIN + 430]
  row(['Measure', 'This period', 'Previous', 'Change'], mx, true)
  for (const m of r.metrics) row([m.label, `${m.value}${m.suffix}`, `${m.prev}${m.suffix}`, formatChange(m)], mx)
  y += 10
  for (const t of r.tables) {
    line(t.title, 13, true, 6)
    if (t.rows.length === 0) {
      line('Nothing in this period.', 10, false, 10)
      continue
    }
    const w = (PAGE_W - 2 * MARGIN) / t.columns.length
    const xs = t.columns.length === 2 ? [MARGIN, MARGIN + 80] : t.columns.map((_, i) => MARGIN + i * w)
    row(t.columns, xs, true)
    for (const cells of t.rows) row(cells, xs)
    y += 10
  }
  line('How these numbers are calculated', 13, true, 6)
  for (const m of r.metrics) line(`${m.label}: ${m.definition}`, 9, false, 3)
  for (const n of r.notes) line(n, 9, false, 3)
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(`Atlas · page ${i} of ${pages}`, MARGIN, PAGE_H - 20)
  }
  return doc.output('blob')
}
