import { useId } from 'react'
import type { Bar } from './BarChart'

interface Props {
  data: Bar[]
  label: string
  height?: number
  stroke?: 'peach' | 'mauve' | 'sage'
}

const STROKE_VAR: Record<NonNullable<Props['stroke']>, string> = {
  peach: 'var(--tile-peach)',
  mauve: 'var(--tile-mauve)',
  sage: 'var(--tile-sage)',
}

/** Smooth SVG area/sparkline chart matching the Report screen's Project overview card. */
export function AreaChart({ data, label, height = 148, stroke = 'peach' }: Props) {
  const gradId = useId()
  const w = 340
  const padX = 16
  const padTop = 16
  const padBot = 24
  const innerW = w - padX * 2
  const innerH = height - padTop - padBot
  const max = Math.max(1, ...data.map((d) => d.value))
  const step = Math.ceil(Math.max(1, data.length) / 7)
  const color = STROKE_VAR[stroke]

  const pts =
    data.length === 0
      ? []
      : data.map((d, i) => ({
          x: data.length === 1 ? padX + innerW / 2 : padX + (i / (data.length - 1)) * innerW,
          y: padTop + innerH - (d.value / max) * innerH,
          label: d.label,
          value: d.value,
        }))

  const linePath = pts
    .map((p, i) => {
      if (i === 0) return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}`
      const prev = pts[i - 1]!
      const cx = (prev.x + p.x) / 2
      return `C${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    })
    .join(' ')

  const baseY = padTop + innerH
  const areaPath = pts.length > 0 ? `${linePath} L${pts[pts.length - 1]!.x.toFixed(1)} ${baseY} L${pts[0]!.x.toFixed(1)} ${baseY} Z` : ''

  return (
    <svg className="chart" viewBox={`0 0 ${w} ${height}`} role="img" aria-label={label}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((t) => {
        const y = padTop + innerH * t
        return <line key={t} x1={padX} x2={w - padX} y1={y} y2={y} className="axis" />
      })}
      {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
      {linePath && <path d={linePath} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
      {pts.map((p, i) => (
        <g key={`${p.label}-${i}`}>
          <circle cx={p.x} cy={p.y} r="3" fill={color} opacity={data.length <= 14 ? 0.9 : 0}>
            <title>{`${p.label}: ${p.value}`}</title>
          </circle>
          {i % step === 0 && (
            <text x={p.x} y={height - 6} textAnchor="middle" className="lab">
              {p.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  )
}
