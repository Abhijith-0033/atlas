interface Props {
  label: string
  value: number | string
  definition: string
  onOpen?: () => void
}

export function StatCard({ label, value, definition, onOpen }: Props) {
  return (
    <div className="stat">
      <button className="stat-main" onClick={onOpen} disabled={!onOpen} aria-label={`${label}: ${value}${onOpen ? '. Open' : ''}`}>
        <span className="stat-value">{value}</span>
        <span className="stat-label">{label}</span>
      </button>
      <details className="more">
        <summary>How this is counted</summary>
        <p>{definition}</p>
      </details>
    </div>
  )
}
