import type { DocNode } from '@/domain/notes/richtext'

export interface ChecklistTemplate {
  id: string
  title: string
  description: string
  items: string[]
}

export interface NoteTemplate {
  id: string
  title: string
  description: string
  doc: DocNode
}

const p = (text: string): DocNode => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const h2 = (text: string): DocNode => ({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] })
const checklist = (items: string[]): DocNode => ({
  type: 'taskList',
  content: items.map((text) => ({ type: 'taskItem', attrs: { checked: false }, content: [p(text)] })),
})

export const CHECKLIST_TEMPLATES: readonly ChecklistTemplate[] = [
  {
    id: 'groceries',
    title: 'Grocery List',
    description: 'Essential weekly shopping checklist.',
    items: ['Fresh fruits & vegetables', 'Milk, eggs & bread', 'Rice, pasta & grains', 'Coffee or tea', 'Snacks & pantry staples'],
  },
  {
    id: 'travel',
    title: 'Travel Packing',
    description: 'Everything to pack before a trip.',
    items: ['ID / Passport & tickets', 'Chargers & power bank', 'Clothes & toiletries', 'Medications & first aid', 'Headphones & sunglasses'],
  },
  {
    id: 'morning',
    title: 'Morning Routine',
    description: 'Calm, focused start to the day.',
    items: ['Drink water', '10 min stretch or walk', 'Review top 3 priorities', 'Clear inbox & alerts', 'Start first focus block'],
  },
  {
    id: 'weekly-review',
    title: 'Weekly Review',
    description: 'Reset your workspace every week.',
    items: ['Review overdue tasks', 'Check active goals & milestones', 'Check habit streaks', 'Clear notes inbox', 'Plan next week top 3'],
  },
]

export const NOTE_TEMPLATES: readonly NoteTemplate[] = [
  {
    id: 'meeting',
    title: 'Meeting Notes',
    description: 'Agenda, discussion points, decisions, and action items.',
    doc: {
      type: 'doc',
      content: [
        h2('Agenda'),
        p('Main topics to cover…'),
        h2('Key Discussion'),
        p('Notes and context…'),
        h2('Action Items'),
        checklist(['Follow up on next steps', 'Share summary with team']),
      ],
    },
  },
  {
    id: 'daily-reflection',
    title: 'Daily Reflection',
    description: 'Wins, challenges, gratitude, and tomorrow focus.',
    doc: {
      type: 'doc',
      content: [
        h2('Top Wins'),
        p('What went well today?'),
        h2('Challenges'),
        p('What could be improved tomorrow?'),
        h2('Tomorrow Focus'),
        checklist(['Top priority for tomorrow']),
      ],
    },
  },
  {
    id: 'project-brief',
    title: 'Project Brief',
    description: 'Goal, scope, milestones, and risks.',
    doc: {
      type: 'doc',
      content: [
        h2('Objective'),
        p('Why this project matters…'),
        h2('Scope & Deliverables'),
        checklist(['Define requirements', 'Build first draft', 'Review & launch']),
        h2('Risks & Open Questions'),
        p('Track unknowns here…'),
      ],
    },
  },
]
