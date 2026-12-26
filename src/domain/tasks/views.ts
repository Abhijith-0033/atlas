export type TaskView = 'open' | 'today' | 'overdue' | 'completed'
type TaskLike = Record<string, unknown>

const finished = (t: TaskLike) => t.status === 'completed' || t.status === 'cancelled'
const due = (t: TaskLike) => (typeof t.dueDate === 'string' && t.dueDate ? t.dueDate : null)

export function inView(view: TaskView, t: TaskLike, today: string): boolean {
  switch (view) {
    case 'open':
      return !finished(t)
    case 'today':
      return !finished(t) && due(t) === today
    case 'overdue':
      return !finished(t) && due(t) !== null && due(t)! < today
    case 'completed':
      return t.status === 'completed'
  }
}
