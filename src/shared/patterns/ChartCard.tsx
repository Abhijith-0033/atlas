import type { ReactNode } from 'react'
import type { Bar } from './BarChart'

interface Props {
  title: string
  subtitle?: string
  definition: string
  data: Bar[]
  actions?: ReactNode
  className?: string
  children: ReactNode
}

/** Chart frame: title, optional subtitle & controls, how-it-is-calculated note, and a table view of the same numbers. */
export function ChartCard({ title, subtitle, definition, data, actions, className, children }: Props) {
  return (
    <section className={className ? `card ${className}` : 'card'} aria-label={title}>
      <header className="card-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <div className="card-sub">{subtitle}</div>}
        </div>
        {actions}
      </header>
      {children}
      <details className="more">
        <summary>Data and how it is calculated</summary>
        <p>{definition}</p>
        <table>
          <tbody>
            {data.map((d, i) => (
              <tr key={`${d.label}-${i}`}>
                <th scope="row">{d.label}</th>
                <td>{d.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}
