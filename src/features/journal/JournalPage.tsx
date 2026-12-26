import { useMemo, useState, type FormEvent } from 'react'
import { useEntityMutations } from '@/core/createEntityModule'
import type { Entity } from '@/core/db'
import { useRecordSets } from '@/core/queries'
import { journalEntryEntity, journalGoalEntity, journalGoalLogEntity } from '@/domain/entities'
import { buildMonthSummaries, formatMonthKey, monthKeyOf, nextGoalStatus, parseMonth, shiftMonth } from '@/domain/journal/diary'
import { toDateKey } from '@/shared/lib/date'
import { AppSelect } from '@/shared/ui/AppSelect'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'
import { useToast } from '@/shared/ui/Toast'
import { DiaryBook } from './DiaryBook'
import { MonthGrid } from './MonthGrid'

const KEYS = ['journalEntries', 'journalGoals', 'journalGoalLogs'] as const
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** Monthly Daily Journal (Diary) with mood tracking, daily entries, and monthly goal matrix. Backed by Atlas's entity engine & Supabase sync. */
export function JournalPage() {
  const data = useRecordSets(KEYS)
  const entryMut = useEntityMutations(journalEntryEntity)
  const goalMut = useEntityMutations(journalGoalEntity)
  const logMut = useEntityMutations(journalGoalLogEntity)
  const toast = useToast()

  const today = toDateKey()
  const currentMonth = monthKeyOf(today)
  const currentYear = parseMonth(currentMonth).year
  const currentMonthNum = parseMonth(currentMonth).month

  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const [goalModal, setGoalModal] = useState<Entity | 'new' | null>(null)
  const [goalTitle, setGoalTitle] = useState('')
  const [goalError, setGoalError] = useState<string | null>(null)
  const [monthModalOpen, setMonthModalOpen] = useState(false)
  const [pickYear, setPickYear] = useState(String(currentYear))
  const [pickMonth, setPickMonth] = useState(String(currentMonthNum))

  const yearOptions = useMemo(() => {
    const start = 2020
    return Array.from({ length: Math.max(1, currentYear - start + 1) }, (_, i) => {
      const y = String(currentYear - i)
      return { value: y, label: y }
    })
  }, [currentYear])

  const monthOptions = useMemo(() => {
    const y = Number(pickYear)
    const maxM = y === currentYear ? currentMonthNum : 12
    return MONTH_NAMES.slice(0, maxM).map((name, i) => ({ value: String(i + 1), label: name }))
  }, [pickYear, currentYear, currentMonthNum])

  const summaries = useMemo(() => {
    if (!data) return []
    return buildMonthSummaries(data.journalEntries, data.journalGoals, currentMonth, 6)
  }, [data, currentMonth])

  if (!data) return null

  const activeMonth = selectedMonth ?? currentMonth
  const entryMap = new Map<string, Entity>()
  for (const e of data.journalEntries) {
    if (typeof e.date === 'string') entryMap.set(e.date, e)
  }
  const monthGoals = data.journalGoals
    .filter((g) => g.month === activeMonth)
    .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0) || a.createdAt - b.createdAt)

  const saveEntry = async (date: string, content: string, mood: string) => {
    const existing = entryMap.get(date)
    if (existing) {
      await entryMut.update(existing, { date, content, mood })
    } else if (content.trim() || mood) {
      await entryMut.createRecord({ date, content, mood })
    }
    toast.push('Journal saved')
  }

  const saveMood = async (date: string, mood: string) => {
    const existing = entryMap.get(date)
    if (existing) {
      await entryMut.quickSet(existing, mood, 'mood')
    } else if (mood) {
      await entryMut.createRecord({ date, content: '', mood })
    }
  }

  const toggleLog = async (goalId: string, date: string, currentStatus: number) => {
    const next = nextGoalStatus(currentStatus)
    const existing = data.journalGoalLogs.find((l) => l.goalId === goalId && l.date === date)
    if (existing) {
      await logMut.quickSet(existing, next, 'status')
    } else {
      await logMut.createRecord({ goalId, date, status: next })
    }
  }

  const openAddGoal = () => {
    setGoalTitle('')
    setGoalError(null)
    setGoalModal('new')
  }

  const openEditGoal = (goal: Entity) => {
    setGoalTitle(String(goal.title ?? ''))
    setGoalError(null)
    setGoalModal(goal)
  }

  const submitGoal = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = goalTitle.trim()
    if (!trimmed) {
      setGoalError('Enter a goal name')
      return
    }
    if (trimmed.length > 24) {
      setGoalError('Keep goal name under 24 characters')
      return
    }
    setGoalError(null)
    if (goalModal === 'new') {
      const ok = await goalMut.create({ title: trimmed, month: activeMonth, sortOrder: monthGoals.length })
      if (ok) setGoalModal(null)
    } else if (goalModal) {
      const ok = await goalMut.update(goalModal, {
        title: trimmed,
        month: activeMonth,
        sortOrder: Number(goalModal.sortOrder ?? 0),
      })
      if (ok) setGoalModal(null)
    }
  }

  const deleteGoal = async () => {
    if (!goalModal || goalModal === 'new') return
    const ok = await goalMut.remove(goalModal)
    if (ok) setGoalModal(null)
  }

  const openNewMonth = () => {
    setPickYear(String(currentYear))
    setPickMonth(String(currentMonthNum))
    setMonthModalOpen(true)
  }

  const createOrOpenMonth = (e: FormEvent) => {
    e.preventDefault()
    const y = Number(pickYear)
    const m = Math.min(Number(pickMonth), y === currentYear ? currentMonthNum : 12)
    const key = formatMonthKey(y, m)
    setMonthModalOpen(false)
    setSelectedMonth(key)
  }

  return (
    <>
      {selectedMonth === null ? (
        <MonthGrid months={summaries} currentMonth={currentMonth} onSelect={setSelectedMonth} onCreateMonth={openNewMonth} />
      ) : (
        <DiaryBook
          month={selectedMonth}
          today={today}
          entries={entryMap}
          goals={monthGoals}
          logs={data.journalGoalLogs}
          onBack={() => setSelectedMonth(null)}
          onPrev={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}
          onNext={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}
          nextDisabled={shiftMonth(selectedMonth, 1) > currentMonth}
          onSaveEntry={saveEntry}
          onSaveMood={saveMood}
          onToggleLog={toggleLog}
          onAddGoal={openAddGoal}
          onEditGoal={openEditGoal}
        />
      )}

      <Modal open={monthModalOpen} onClose={() => setMonthModalOpen(false)} labelledBy="new-month-title">
        <form onSubmit={createOrOpenMonth}>
          <h2 id="new-month-title">Create journal for a month</h2>
          <p className="note" style={{ marginTop: 0 }}>
            Pick any month and year to open its diary book and monthly goal tracker.
          </p>
          <div className="field">
            <label htmlFor="jm-year">Year</label>
            <AppSelect
              id="jm-year"
              ariaLabel="Year"
              value={pickYear}
              options={yearOptions}
              onChange={(y) => {
                setPickYear(y)
                if (Number(y) === currentYear && Number(pickMonth) > currentMonthNum) {
                  setPickMonth(String(currentMonthNum))
                }
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="jm-month">Month</label>
            <AppSelect id="jm-month" ariaLabel="Month" value={pickMonth} options={monthOptions} onChange={setPickMonth} />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn cancel" onClick={() => setMonthModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn create">
              Open journal
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={goalModal !== null} onClose={() => setGoalModal(null)} labelledBy="journal-goal-title">
        <form onSubmit={(e) => void submitGoal(e)}>
          <h2 id="journal-goal-title">{goalModal === 'new' ? 'Add monthly goal' : 'Edit monthly goal'}</h2>
          <div className="field">
            <label htmlFor="jg-input">Goal name</label>
            <input
              id="jg-input"
              autoFocus
              maxLength={24}
              placeholder="e.g. Daily reading"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
            />
            {goalError && (
              <span className="err" role="alert">
                {goalError}
              </span>
            )}
          </div>
          <div className="modal-actions" style={{ justifyContent: goalModal && goalModal !== 'new' ? 'space-between' : 'flex-end' }}>
            {goalModal && goalModal !== 'new' && (
              <button type="button" className="btn danger sm" onClick={() => void deleteGoal()}>
                <Icon name="trash" size={14} />
                Delete
              </button>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn cancel" onClick={() => setGoalModal(null)}>
                Cancel
              </button>
              <button type="submit" className={goalModal === 'new' ? 'btn create' : 'btn primary'}>
                Save
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  )
}
