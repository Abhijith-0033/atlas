interface Props {
  /** 0 to 100 */
  percent: number
  size?: number
  stroke?: number
  label?: string
  tone?: 'sage' | 'mauve' | 'peach'
}

const COLOR: Record<NonNullable<Props['tone']>, string> = {
  sage: 'var(--tile-sage)',
  mauve: 'var(--tile-mauve)',
  peach: 'var(--tile-peach)',
}

/** Circular SVG progress ring matching the rounded Projects cards in the reference UI. */
export function ProgressRing({ percent, size = 68, stroke = 6, label, tone = 'sage' }: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)))
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c - (clamped / 100) * c
  return (
    <div className="progress-ring" style={{ width: size, height: size }} role="img" aria-label={label ?? `${clamped}% complete`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-subtle)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={COLOR[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="progress-ring-text">{clamped}%</span>
    </div>
  )
}
