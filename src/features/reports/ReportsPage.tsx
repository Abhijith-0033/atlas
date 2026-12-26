import { useState } from 'react'
import { useNav } from '@/app/nav'
import { renderReportPdf } from '@/core/reports/pdf'
import { useRecordSets } from '@/core/queries'
import { completedPerDay, habitDaily } from '@/domain/dashboard/analytics'
import { buildReport, formatChange, type Period } from '@/domain/reports/report'
import { downloadBlob, downloadText, toCsv } from '@/shared/lib/csv'
import { toDateKey } from '@/shared/lib/date'
import { Icon } from '@/shared/ui/Icon'
import { StatusTile } from '@/shared/patterns/StatusTile'
import { GroupedBarChart } from '@/shared/patterns/GroupedBarChart'
import { AreaChart } from '@/shared/patterns/AreaChart'
import { ChartCard } from '@/shared/patterns/ChartCard'

const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Last 7 days' },
  { id: 'month', label: 'Last 30 days' },
]
const KEYS = ['tasks', 'habits', 'checkins', 'notes', 'goals', 'milestones', 'focusSessions', 'notifications'] as const

/** Daily, weekly and monthly reports styled like the reference Report screen, with KPI wave cards & charts. */
export function ReportsPage() {
  const data = useRecordSets(KEYS)
  const nav = useNav()
  const [period, setPeriod] = useState<Period>('week')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!data) return null
  const today = toDateKey()
  const report = buildReport(data, period, today)
  const days = period === 'month' ? 30 : 7
  const completedSeries = completedPerDay(data, today, days)
  const habitSeries = habitDaily(data, today, days)
  const grouped = completedSeries.slice(-7).map((c, i) => ({
    label: c.label,
    a: c.value,
    b: habitSeries.slice(-7)[i]?.value ?? 0,
  }))
  const completedTotal = completedSeries.reduce((s, p) => s + p.value, 0)
  const openTasksCount = data.tasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled').length
  const stem = `atlas-${period === 'today' ? 'daily' : period === 'week' ? 'weekly' : 'monthly'}-report-${today}`

  const pdf = async () => {
    setBusy(true)
    setError(null)
    try {
      downloadBlob(`${stem}.pdf`, await renderReportPdf(report))
    } catch {
      setError('The PDF could not be created. Try the CSV instead.')
    } finally {
      setBusy(false)
    }
  }
  const csv = () =>
    downloadText(
      `${stem}.csv`,
      toCsv([
        [report.title, `${report.range.from} to ${report.range.to}`],
        [],
        ['Measure', 'This period', 'Previous period', 'Change', 'How it is calculated'],
        ...report.metrics.map((m) => [m.label, `${m.value}${m.suffix}`, `${m.prev}${m.suffix}`, formatChange(m), m.definition]),
        ...report.tables.flatMap((t) => [[], [t.title], t.columns, ...t.rows]),
      ]),
    )

  return (
    <section>
      <header className="page-top">
        <div className="page-top-left">
          <button type="button" className="icon-btn soft" aria-label="Back to home" onClick={() => nav.go('dashboard')}>
            <Icon name="back" size={18} />
          </button>
          <h1 style={{ margin: 0 }}>Report</h1>
        </div>
        <div className="page-top-actions">
          <button
            type="button"
            className="btn primary sm icon-only"
            aria-label="Download PDF"
            title="Download PDF"
            disabled={busy}
            onClick={() => void pdf()}
          >
            <Icon name="notes" size={16} />
          </button>
          <button type="button" className="btn sm icon-only" aria-label="Download CSV" title="Download CSV" onClick={csv}>
            <Icon name="download" size={16} />
          </button>
        </div>
      </header>

      <div className="bar" style={{ justifyContent: 'space-between' }}>
        <div className="tabs" role="group" aria-label="Period" style={{ margin: 0 }}>
          {PERIODS.map((p) => (
            <button key={p.id} type="button" className="tab" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}

      {/* Reference Screen 3: Task Overview with 2 pastel wave KPI cards */}
      <h2>Task Overview</h2>
      <div className="tile-grid">
        <StatusTile
          tone="mauve"
          variant="kpi"
          label="Completed Tasks"
          count={completedTotal}
          wave={completedSeries.map((p) => p.value)}
          onClick={() => nav.go('tasks')}
        />
        <StatusTile
          tone="peach"
          variant="kpi"
          label="Ongoing Tasks"
          count={openTasksCount}
          wave={habitSeries.map((p) => p.value)}
          onClick={() => nav.go('tasks')}
        />
      </div>

      {/* Reference Screen 3: Daily grouped bar chart + Smooth area chart */}
      <div className="charts" style={{ marginBottom: 24 }}>
        <ChartCard
          title="Daily tasks overview"
          subtitle={`${report.range.from} to ${report.range.to}`}
          definition="Completed tasks compared with completed habits each day over the last 7 days."
          data={completedSeries.slice(-7)}
        >
          <GroupedBarChart data={grouped} labelA="Completed" labelB="Habits" ariaLabel="Daily completed tasks and habits" />
        </ChartCard>
        <ChartCard
          title="Activity overview"
          subtitle={period === 'month' ? 'Last 30 days' : 'Weekly'}
          definition="Habits meeting their daily target across the selected period."
          data={habitSeries}
        >
          <AreaChart data={habitSeries} label="Habit completion trend" stroke="peach" />
        </ChartCard>
      </div>

      <h2>{report.title}</h2>
      <p className="note">
        {report.range.from === report.range.to ? report.range.from : `${report.range.from} to ${report.range.to}`}, compared with the{' '}
        {report.prevRange.from === report.prevRange.to ? 'day' : 'period'} before it.
      </p>
      <div className="report-table-card">
        <table className="diff report">
          <caption className="sr-only">Summary of {report.title.toLowerCase()}</caption>
          <thead>
            <tr>
              <th>Measure</th>
              <th>This period</th>
              <th>Previous</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {report.metrics.map((m) => (
              <tr key={m.label}>
                <th scope="row">{m.label}</th>
                <td>
                  {m.value}
                  {m.suffix}
                </td>
                <td>
                  {m.prev}
                  {m.suffix}
                </td>
                <td>{formatChange(m)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {report.tables.map((t) => (
        <div key={t.title} className="report-table-card">
          <h3>{t.title}</h3>
          {t.rows.length === 0 ? (
            <p className="empty small">Nothing in this period.</p>
          ) : (
            <table className="diff report">
              <thead>
                <tr>
                  {t.columns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((c, j) => (
                      <td key={j}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}

      <details className="more">
        <summary>How these numbers are calculated</summary>
        {report.metrics.map((m) => (
          <p key={m.label}>
            <strong>{m.label}.</strong> {m.definition}
          </p>
        ))}
        {report.notes.map((n) => (
          <p key={n}>{n}</p>
        ))}
      </details>
    </section>
  )
}
