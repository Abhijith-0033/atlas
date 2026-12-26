import { useState, type FormEvent } from 'react'
import type { Entity } from '@/core/db'
import { MOOD_OPTIONS, dailyCompletionPoints, dateKeyForDay, daysInMonth, formatMonthLabel } from '@/domain/journal/diary'
import { AreaChart } from '@/shared/patterns/AreaChart'
import { ChartCard } from '@/shared/patterns/ChartCard'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'

interface Props {
  month: string
  today: string
  entries: Map<string, Entity>
  goals: Entity[]
  logs: Entity[]
  onBack: () => void
  onPrev: () => void
  onNext: () => void
  nextDisabled: boolean
  onSaveEntry: (date: string, content: string, mood: string) => Promise<void>
  onSaveMood: (date: string, mood: string) => Promise<void>
  onToggleLog: (goalId: string, date: string, currentStatus: number) => Promise<void>
  onAddGoal: () => void
  onEditGoal: (goal: Entity) => void
}

/** Two-page monthly Diary Book: daily mood + journal entries on the left, goal check matrix on the right, and a shared AreaChart summary below. */
export function DiaryBook({
  month,
  today,
  entries,
  goals,
  logs,
  onBack,
  onPrev,
  onNext,
  nextDisabled,
  onSaveEntry,
  onSaveMood,
  onToggleLog,
  onAddGoal,
  onEditGoal,
}: Props) {
  const [editingDate, setEditingDate] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [moodDate, setMoodDate] = useState<string | null>(null)

  const totalDays = daysInMonth(month)
  const days = Array.from({ length: totalDays }, (_, i) => i + 1)

  const logStatus = (goalId: string, date: string): number => {
    const found = logs.find((l) => l.goalId === goalId && l.date === date)
    return found ? Number(found.status) : 0
  }

  const startEdit = (date: string, existing: string) => {
    setEditingDate(date)
    setDraft(existing)
  }

  const commitEdit = async (e: FormEvent, date: string) => {
    e.preventDefault()
    const currentMood = String(entries.get(date)?.mood ?? '')
    await onSaveEntry(date, draft, currentMood)
    setEditingDate(null)
  }

  const chartPoints = dailyCompletionPoints(
    month,
    today,
    goals.map((g) => g.id),
    logs,
  )
    .filter((p) => !p.future)
    .map((p) => ({ label: p.label, value: p.value }))

  const activeMood = moodDate ? String(entries.get(moodDate)?.mood ?? '') : ''

  return (
    <section className="journal-book-shell" aria-label={`Journal for ${formatMonthLabel(month)}`}>
      <header className="page-top" style={{ marginBottom: 0 }}>
        <button type="button" className="icon-btn soft" aria-label="Back to months" onClick={onBack}>
          <Icon name="back" size={18} />
        </button>
        <div className="journal-nav">
          <button type="button" className="icon-btn soft" aria-label="Previous month" onClick={onPrev}>
            <Icon name="back" size={16} />
          </button>
          <h1 className="journal-nav-title">{formatMonthLabel(month)}</h1>
          <button type="button" className="icon-btn soft" aria-label="Next month" disabled={nextDisabled} onClick={onNext}>
            <Icon name="chevronRight" size={16} />
          </button>
        </div>
      </header>

      <div className="journal-book">
        {/* Left Page: Daily Diary Entries + Mood */}
        <div className="journal-page">
          <div className="journal-page-head">
            <h2>Daily Diary</h2>
            <span className="note" style={{ fontSize: 12 }}>
              Tap any past day or today
            </span>
          </div>
          <div className="journal-cols-head" aria-hidden="true">
            <span>Mood</span>
            <span>Day</span>
            <span>Entry</span>
          </div>
          <div className="journal-rows">
            {days.map((day) => {
              const dk = dateKeyForDay(month, day)
              const entry = entries.get(dk)
              const content = String(entry?.content ?? '')
              const mood = String(entry?.mood ?? '')
              const isToday = dk === today
              const isFuture = dk > today
              const isEditing = editingDate === dk

              return (
                <div
                  key={dk}
                  className="journal-row"
                  data-today={isToday}
                  data-future={isFuture}
                  data-editing={isEditing}
                >
                  <button
                    type="button"
                    className="journal-mood-btn"
                    disabled={isFuture}
                    aria-label={`Set mood for ${dk}`}
                    onClick={() => setMoodDate(dk)}
                  >
                    {mood || '—'}
                  </button>
                  <span className="journal-day-num">{day}</span>
                  {isEditing ? (
                    <form className="journal-edit-form" onSubmit={(e) => void commitEdit(e, dk)}>
                      <textarea
                        autoFocus
                        aria-label={`Journal entry for ${dk}`}
                        placeholder="Write about your day..."
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                      />
                      <div className="journal-edit-actions">
                        <button type="button" className="btn sm cancel" onClick={() => setEditingDate(null)}>
                          Cancel
                        </button>
                        <button type="submit" className="btn primary sm">
                          Save
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      className={content ? 'journal-entry-trigger' : 'journal-entry-trigger empty-text'}
                      disabled={isFuture}
                      onClick={() => startEdit(dk, content)}
                    >
                      {content || (isFuture ? '' : 'tap to write...')}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Right Page: Monthly Goals Tracking Matrix */}
        <div className="journal-page">
          <div className="journal-page-head">
            <h2>Monthly Goals</h2>
            {goals.length < 12 && (
              <button type="button" className="btn create sm icon-only" aria-label="Add goal" title="Add goal" onClick={onAddGoal}>
                <Icon name="plus" size={15} strokeWidth={2.5} />
              </button>
            )}
          </div>
          {goals.length === 0 ? (
            <div className="journal-goals-empty">
              <p style={{ margin: 0 }}>No goals for {formatMonthLabel(month)} yet.</p>
              <button type="button" className="btn create" onClick={onAddGoal}>
                <Icon name="plus" size={16} />
                Add your first goal
              </button>
            </div>
          ) : (
            <div className="journal-matrix-wrap">
              <table className="journal-matrix">
                <thead>
                  <tr>
                    <th scope="col" className="journal-day-cell">
                      Day
                    </th>
                    {goals.map((g) => (
                      <th key={g.id} scope="col">
                        <button
                          type="button"
                          className="journal-goal-head"
                          title={`Edit ${String(g.title)}`}
                          onClick={() => onEditGoal(g)}
                        >
                          {String(g.title)}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => {
                    const dk = dateKeyForDay(month, day)
                    const isToday = dk === today
                    const isFuture = dk > today
                    return (
                      <tr key={dk} data-today={isToday}>
                        <td className="journal-day-cell">{day}</td>
                        {goals.map((g) => {
                          const status = logStatus(g.id, dk)
                          const cls = status === 1 ? 'done' : status === 2 ? 'missed' : ''
                          const sym = status === 1 ? '+' : status === 2 ? '×' : ''
                          const statusText = status === 1 ? 'done' : status === 2 ? 'missed' : 'unmarked'
                          return (
                            <td key={g.id}>
                              <button
                                type="button"
                                className={`journal-check-btn ${cls}`}
                                disabled={isFuture}
                                aria-label={`${String(g.title)} on day ${day}: ${statusText}. Tap to cycle.`}
                                onClick={() => void onToggleLog(g.id, dk, status)}
                              >
                                {sym}
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {goals.length > 0 && chartPoints.length > 0 && (
        <ChartCard
          title="Daily goal completion"
          subtitle={formatMonthLabel(month)}
          definition={`Number of goals marked done (+) each day out of ${goals.length} monthly goals.`}
          data={chartPoints}
        >
          <AreaChart data={chartPoints} label={`Daily goal completion for ${formatMonthLabel(month)}`} stroke="sage" />
        </ChartCard>
      )}

      {/* Shared Modal for Mood Selection */}
      <Modal open={moodDate !== null} onClose={() => setMoodDate(null)} labelledBy="mood-modal-title">
        <h2 id="mood-modal-title">How did you feel?</h2>
        <p className="note" style={{ marginTop: 0 }}>
          {moodDate}
        </p>
        <div className="journal-mood-grid">
          {MOOD_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              className="journal-mood-opt"
              aria-pressed={activeMood === opt.emoji}
              onClick={() => {
                if (moodDate) void onSaveMood(moodDate, opt.emoji)
                setMoodDate(null)
              }}
            >
              <span>{opt.emoji || '—'}</span>
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => setMoodDate(null)}>
            Close
          </button>
        </div>
      </Modal>
    </section>
  )
}
