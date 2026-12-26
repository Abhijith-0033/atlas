import { useState } from 'react'
import { useRecordSets } from '@/core/queries'
import { useEntityMutations } from '@/core/createEntityModule'
import { taskEntity } from '@/domain/entities'
import { APP_DEFAULTS } from '@/core/config/defaults'
import { useAppSettings } from '@/core/settings/store'
import { useNav } from '@/app/nav'
import { useFormats } from '@/shared/hooks/useT'
import { toDateKey } from '@/shared/lib/date'
import { downloadText, toCsv } from '@/shared/lib/csv'
import { useToast } from '@/shared/ui/Toast'
import { Icon } from '@/shared/ui/Icon'
import { AppSelect } from '@/shared/ui/AppSelect'
import { StatusTile } from '@/shared/patterns/StatusTile'
import { BarChart } from '@/shared/patterns/BarChart'
import { AreaChart } from '@/shared/patterns/AreaChart'
import { GroupedBarChart } from '@/shared/patterns/GroupedBarChart'
import { ChartCard } from '@/shared/patterns/ChartCard'
import { StatCard } from '@/shared/patterns/StatCard'
import {
  buildInsights,
  completedPerDay,
  computeMetrics,
  habitDaily,
  openByPriority,
  upcomingWorkload,
  type Data,
} from '@/domain/dashboard/analytics'
import { inView } from '@/domain/tasks/views'

type PreviewFilter = 'all' | 'today' | 'overdue' | 'completed'

function useDashboardData() {
  return useRecordSets(['tasks', 'subtasks', 'notes', 'habits', 'checkins', 'notifications', 'goals'] as const)
}

export function DashboardPage() {
  const data = useDashboardData()
  const taskMut = useEntityMutations(taskEntity)
  const nav = useNav()
  const fmt = useFormats()
  const toast = useToast()
  const [settings] = useAppSettings()
  const [picked, setRange] = useState<number | null>(null)
  const [filter, setFilter] = useState<PreviewFilter>('all')
  const range = picked ?? settings.dashboard.rangeDays
  if (!data) return null

  const analyticsData: Data = data
  const today = toDateKey()
  const m = computeMetrics(analyticsData, today)
  const habitPoints = habitDaily(analyticsData, today, range)
  const completed = completedPerDay(analyticsData, today, range)
  const priority = openByPriority(analyticsData, today)
  const workload = upcomingWorkload(analyticsData, today, APP_DEFAULTS.dashboard.upcomingDays)
  const insights = buildInsights(analyticsData, today, {
    graceDays: settings.habits.graceDays,
    windowDays: settings.habits.windowDays,
  })

  const groupedRecent = completed.slice(-7).map((c, i) => ({
    label: c.label,
    a: c.value,
    b: habitPoints.slice(-7)[i]?.value ?? 0,
  }))

  const previewTasks = data.tasks
    .filter((t) => {
      if (filter === 'all') return true
      return inView(filter, t, today)
    })
    .slice(0, 5)

  const secondaryStats = [
    { label: 'Habits', value: m.activeHabits, page: 'habits', def: 'Habits that are not in Trash.' },
    { label: 'Active goals', value: m.activeGoals, page: 'goals', def: 'Goals whose status is Active.' },
    { label: 'Notes', value: m.notes, page: 'notes', def: 'Notes that are not in Trash.' },
    { label: 'Unread alerts', value: m.unread, page: 'notifications', def: 'Notifications you have not marked as read.' },
  ]

  const habitDef = `For each day, the number of habits whose logged total reached the habit's daily target. Yes/no habits need one check-in.`
  const exportCsv = () =>
    downloadText(
      `atlas-report-${today}.csv`,
      toCsv([
        ['Metric', 'Value', 'Definition'],
        ['Open tasks', m.openTasks, 'Tasks that are not completed or cancelled.'],
        ['Due today', m.dueToday, 'Open tasks whose due date is today.'],
        ['Overdue', m.overdue, 'Open tasks with a due date before today.'],
        ['Completed tasks', m.completedTasks, 'Tasks with status Completed, of all time.'],
        ...secondaryStats.map((s) => [s.label, s.value, s.def]),
        [],
        ['Date', 'Habits completed', habitDef],
        ...habitPoints.map((p) => [p.date, p.value, '']),
      ]),
    )

  const toggleTask = async (task: (typeof data.tasks)[number], done: boolean) => {
    await taskMut.quickSet(task, done ? 'completed' : 'not_started')
    toast.push(done ? 'Task completed' : 'Task reopened')
  }

  return (
    <section>
      <header className="page-top">
        <div>
          <div className="date-eyebrow">
            <span>{fmt.day(today, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            <Icon name="calendar" size={14} />
          </div>
          <h1 style={{ margin: 0 }}>Today</h1>
        </div>
        <div className="page-top-actions">
          <button type="button" className="icon-btn soft" aria-label="View reports" onClick={() => nav.go('reports')}>
            <Icon name="reports" size={18} />
          </button>
          <button type="button" className="icon-btn soft" aria-label="Export CSV" onClick={exportCsv}>
            <Icon name="download" size={18} />
          </button>
        </div>
      </header>

      {/* Reference Screen 1: 2x2 Pastel Status Tiles */}
      <div className="tile-grid quad" role="region" aria-label="Task summary">
        <StatusTile tone="mauve" label="Ongoing" count={m.openTasks} icon="repeat" onClick={() => nav.go('tasks')} />
        <StatusTile tone="peach" label="In Process" count={m.dueToday} icon="clock" onClick={() => nav.go('tasks')} />
        <StatusTile tone="sage" label="Completed" count={m.completedTasks} icon="checkDoc" onClick={() => nav.go('tasks')} />
        <StatusTile tone="coral" label="Overdue" count={m.overdue} icon="cancelDoc" onClick={() => nav.go('tasks')} />
      </div>

      {/* Reference Screen 1: Add Task Section + Filter + Task Cards */}
      <div className="section-bar">
        <div className="section-bar-left">
          <h2>Add Task</h2>
          <button type="button" className="mini-add" aria-label="Add a task" onClick={() => nav.create('tasks')}>
            <Icon name="plus" size={15} strokeWidth={2.5} />
          </button>
        </div>
        <AppSelect
          variant="ghost"
          ariaLabel="Filter tasks preview"
          value={filter}
          options={[
            { value: 'all', label: 'All Tasks' },
            { value: 'today', label: 'Due Today' },
            { value: 'overdue', label: 'Overdue' },
            { value: 'completed', label: 'Completed' },
          ]}
          onChange={(v) => setFilter(v as PreviewFilter)}
        />
      </div>

      {data.tasks.length + data.habits.length + data.notes.length === 0 ? (
        <div className="empty">
          <p style={{ margin: '0 0 16px' }}>
            Nothing to analyse yet. Add a task, habit or note and your workspace fills in from your real records.
          </p>
          <div className="bar" style={{ justifyContent: 'center', marginBottom: 0 }}>
            <button type="button" className="btn create" onClick={() => nav.create('tasks')}>
              Add a task
            </button>
            <button type="button" className="btn" onClick={() => nav.create('habits')}>
              Add a habit
            </button>
          </div>
        </div>
      ) : previewTasks.length === 0 ? (
        <p className="empty">No tasks match this filter.</p>
      ) : (
        <div className="task-stack">
          {previewTasks.map((t) => {
            const done = t.status === 'completed'
            const subs = data.subtasks.filter((s) => s.taskId === t.id)
            const pct = done
              ? 100
              : subs.length > 0
                ? Math.round((subs.filter((s) => s.done).length / subs.length) * 100)
                : t.status === 'in_progress'
                  ? 55
                  : 20
            const barTone = done ? 'sage' : t.status === 'cancelled' ? 'coral' : t.status === 'in_progress' ? 'peach' : 'mauve'
            const due = typeof t.dueDate === 'string' && t.dueDate ? t.dueDate : null
            return (
              <article className="task-card" key={t.id}>
                <input
                  type="checkbox"
                  aria-label={`Mark ${String(t.title)} complete`}
                  checked={done}
                  onChange={(e) => void toggleTask(t, e.target.checked)}
                />
                <div className="task-card-body">
                  <span className={done ? 'task-card-title done' : 'task-card-title'}>{String(t.title)}</span>
                  <div className={`mini-progress ${barTone}`} aria-hidden="true">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="task-card-meta">
                  {due && <span className={due < today && !done ? 'due overdue' : undefined}>{fmt.date(due)}</span>}
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32 }}
                    aria-label={`Open ${String(t.title)} in tasks`}
                    onClick={() => nav.go('tasks')}
                  >
                    <Icon name="chevronRight" size={16} />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {insights.length > 0 && (
        <>
          <h2>Insights</h2>
          <ul className="insights" aria-label="Insights">
            {insights.map((i) => (
              <li key={i.id}>
                <span>{i.text}</span>
                {i.go && (
                  <button type="button" className="link" onClick={() => nav.go(i.go!)}>
                    View
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>Overview</h2>
      <div className="stats">
        {secondaryStats.map((s) => (
          <StatCard key={s.label} label={s.label} value={s.value} definition={s.def} onOpen={() => nav.go(s.page)} />
        ))}
      </div>

      {data.tasks.length + data.habits.length + data.notes.length > 0 && (
        <div className="charts">
          <ChartCard
            className="span-2"
            title="Daily tasks & habits overview"
            subtitle="Last 7 days"
            definition="Tasks completed per day compared against habits completed per day over the last 7 days."
            data={completed.slice(-7)}
          >
            <GroupedBarChart
              data={groupedRecent}
              labelA="Tasks completed"
              labelB="Habits done"
              ariaLabel="Tasks and habits completed over the last 7 days"
            />
          </ChartCard>
          <ChartCard
            title="Habits completed per day"
            definition={habitDef}
            data={habitPoints}
            actions={
              <AppSelect
                variant="pill"
                ariaLabel="Date range"
                value={String(range)}
                options={APP_DEFAULTS.dashboard.rangeOptions.map((r) => ({ value: String(r), label: `Last ${r} days` }))}
                onChange={(v) => setRange(Number(v))}
              />
            }
          >
            <AreaChart data={habitPoints} label={`Habits completed per day over the last ${range} days`} stroke="peach" />
          </ChartCard>
          <ChartCard
            title="Due in the next 7 days"
            definition="Open tasks grouped by due date, starting today. Tasks without a due date are not shown."
            data={workload}
          >
            <BarChart data={workload} label="Open tasks due each day this week" />
          </ChartCard>
          <ChartCard title="Open tasks by priority" definition="Open tasks grouped by their priority label." data={priority}>
            <BarChart data={priority} label="Open tasks by priority" />
          </ChartCard>
        </div>
      )}
    </section>
  )
}
