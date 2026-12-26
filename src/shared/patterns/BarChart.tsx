export interface Bar {
  label: string
  value: number
}

/** Rounded pastel SVG bar chart. Colors come from tokens; every bar has a title for hover and screen readers. */
export function BarChart({ data, label, height = 156 }: { data: Bar[]; label: string; height?: number }) {
  const w = 340
  const padX = 14
  const padTop = 18
  const padBot = 24
  const innerH = height - padTop - padBot
  const max = Math.max(1, ...data.map((d) => d.value))
  const bw = (w - padX * 2) / Math.max(1, data.length)
  const rectW = Math.min(20, Math.max(4, bw * 0.56))
  const step = Math.ceil(Math.max(1, data.length) / 7)
  const baseY = padTop + innerH

  return (
    <svg className="chart" viewBox={`0 0 ${w} ${height}`} role="img" aria-label={label}>
      {[0, 0.5, 1].map((t) => {
        const y = padTop + innerH * t
        return <line key={t} x1={padX} x2={w - padX} y1={y} y2={y} className="axis" />
      })}
      {data.map((d, i) => {
        const h = (d.value / max) * innerH
        const cx = padX + i * bw + bw / 2
        const cls = i % 2 === 0 ? 'bar-a' : 'bar-b'
        return (
          <g key={`${d.label}-${i}`}>
            <rect className={cls} x={cx - rectW / 2} y={baseY - h} width={rectW} height={h} rx={Math.min(6, rectW / 2)}>
              <title>{`${d.label}: ${d.value}`}</title>
            </rect>
            {d.value > 0 && data.length <= 14 && (
              <text x={cx} y={baseY - h - 5} textAnchor="middle" className="val">
                {d.value}
              </text>
            )}
            {i % step === 0 && (
              <text x={cx} y={height - 6} textAnchor="middle" className="lab">
                {d.label}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
