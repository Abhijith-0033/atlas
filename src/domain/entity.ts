import type { z } from 'zod'

/** Pure entity definitions: no React, no storage. The engine in core/ turns these into CRUD. */
export type EntityKey =
  | 'tasks'
  | 'notes'
  | 'habits'
  | 'checkins'
  | 'subtasks'
  | 'notifications'
  | 'folders'
  | 'vault'
  | 'vaultNotes'
  | 'focusSessions'
  | 'goals'
  | 'milestones'
  | 'journalEntries'
  | 'journalGoals'
  | 'journalGoalLogs'
export type FieldType = 'multirelation' | 'richtext' | 'relation' | 'time' | 'text' | 'textarea' | 'select' | 'date' | 'number' | 'checkbox'
export interface FieldDef {
  name: string
  label: string
  type: FieldType
  options?: { value: string; label: string }[]
  fallbackField?: string
  source?: EntityKey
  labelField?: string
  /** Optional predicate controlling when this field is displayed and kept on submit. Must be pure. */
  showWhen?: (values: Record<string, unknown>) => boolean
}
export interface EntityConfig {
  key: EntityKey
  /** Confirmation is on by default. Turning it off is an explicit, reviewed exception (see docs/adr). */
  confirm?: { edit?: boolean; delete?: boolean }
  /** Hide create/edit for system-generated entities (e.g. notifications). */
  ops?: { create?: boolean; edit?: boolean }
  /** The only field(s) `quickSet` may change without a dialog (checkbox or status flips that are easy to undo). */
  /** Computes extra stored fields from the submitted ones (e.g. a plain-text mirror of rich content). Must be pure. */
  derive?: (input: Record<string, unknown>, existing: Record<string, unknown> | undefined, now: number) => Record<string, unknown>
  /** Fields included in text search. Defaults to every stored value. */
  searchFields?: string[]
  toggleField?: string | string[]
  /** Child entities removed, restored and purged together with their parent. */
  children?: { key: EntityKey; foreignKey: string }[]
  singular: string
  plural: string
  schema: z.ZodObject<z.ZodRawShape>
  fields: FieldDef[]
  titleField: string
  subtitleField?: string
}
export const defineEntity = (c: EntityConfig): EntityConfig => c
