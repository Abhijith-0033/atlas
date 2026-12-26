import { Icon, type IconName } from '@/shared/ui/Icon'

export type TileTone = 'mauve' | 'peach' | 'sage' | 'coral'

interface Props {
  tone: TileTone
  label: string
  count: number | string
  icon?: IconName
  wave?: number[]
  variant?: 'default' | 'kpi'
  onClick?: () => void
}

function buildWavePath(values: number[], width = 140, height = 34): string {
  if (values.length < 2) {
    return `M0 ${height * 0.62} Q ${width * 0.25} ${height * 0.28}, ${width * 0.5} ${height * 0.56} T ${width} ${height * 0.42}`
  }
  const max = Math.max(1, ...values)
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * width,
    y: height - 5 - (v / max) * (height - 10),
  }))
  return pts
    .map((p, i) => {
      if (i === 0) return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}`
      const prev = pts[i - 1]!
      const cx = (prev.x + p.x) / 2
      return `C${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    })
    .join(' ')
}

/** Pastel rounded status tile used on Today (2x2 grid) and Report (KPI cards with sparkline wave). */
export function StatusTile({ tone, label, count, icon, wave, variant = 'default', onClick }: Props) {
  const kpi = variant === 'kpi'
  return (
    <button
      type="button"
      className={`status-tile ${tone}${kpi ? ' kpi' : ''}`}
      onClick={onClick}
      disabled={!onClick}
      aria-label={`${label}: ${count}`}
    >
      <span className="blob-1" aria-hidden="true" />
      <span className="blob-2" aria-hidden="true" />
      {kpi ? (
        <>
          <span className="status-tile-count">{count}</span>
          <span className="status-tile-label">{label}</span>
          <svg className="tile-wave" viewBox="0 0 140 34" preserveAspectRatio="none" aria-hidden="true">
            <path d={buildWavePath(wave ?? [])} fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </>
      ) : (
        <>
          <div className="status-tile-top">
            <span className="status-tile-count">{count}</span>
            {icon && (
              <span className="status-tile-icon" aria-hidden="true">
                <Icon name={icon} size={17} />
              </span>
            )}
          </div>
          <span className="status-tile-label">{label}</span>
        </>
      )}
    </button>
  )
}
