export interface GroupedBarPoint {
  label: string
  a: number
  b: number
}

interface Props {
  data: GroupedBarPoint[]
  labelA: string
  labelB: string
  ariaLabel: string
  height?: number
}

/** Dual rounded-top vertical bar chart (mauve + peach) matching the Report screen's Daily tasks overview. */
export function GroupedBarChart({ data, labelA, labelB, ariaLabel, height = 160 }: Props) {
  const w = 340
  const padX = 16
  const padTop = 14
  const padBot = 24
  const innerW = w - padX * 2
  const innerH = height - padTop - padBot
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]))
  const slot = innerW / Math.max(1, data.length)
  const barW = Math.min(10, Math.max(4, slot * 0.24))
  const step = Math.ceil(Math.max(1, data.length) / 7)
  const baseY = padTop + innerH

  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${w} ${height}`} role="img" aria-label={ariaLabel}>
        {[0, 0.5, 1].map((t) => {
          const y = padTop + innerH * t
          return <line key={t} x1={padX} x2={w - padX} y1={y} y2={y} className="axis" />
        })}
        {data.map((d, i) => {
          const cx = padX + i * slot + slot / 2
          const hA = Math.max(d.a > 0 ? 4 : 0, (d.a / max) * innerH)
          const hB = Math.max(d.b > 0 ? 4 : 0, (d.b / max) * innerH)
          return (
            <g key={`${d.label}-${i}`}>
              <rect className="bar-a" x={cx - barW - 2} y={baseY - hA} width={barW} height={hA} rx={barW / 2}>
                <title>{`${d.label} ${labelA}: ${d.a}`}</title>
              </rect>
              <rect className="bar-b" x={cx + 2} y={baseY - hB} width={barW} height={hB} rx={barW / 2}>
                <title>{`${d.label} ${labelB}: ${d.b}`}</title>
              </rect>
              {i % step === 0 && (
                <text x={cx} y={height - 6} textAnchor="middle" className="lab">
                  {d.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <div className="chart-legend" aria-hidden="true">
        <span>
          <i className="legend-dot mauve" />
          {labelA}
        </span>
        <span>
          <i className="legend-dot peach" />
          {labelB}
        </span>
      </div>
    </div>
  )
}
