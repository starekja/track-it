import { addDays, startOfDay } from 'date-fns'
import { db, TYPE_LABELS, type Entry, type EntryType, type Settings } from './db'
import { formatClock } from '../lib/time'
import { isFullDay } from '../lib/day'

export interface EntryDraft {
  type: EntryType
  projectId?: number
  workplaceId?: number
  start: Date
  end: Date
  note?: string
}

/** Záznamy, které zasahují do daného dne (včetně běžícího). */
export async function entriesOfDay(day: Date) {
  const from = startOfDay(day)
  const to = addDays(from, 1)
  const list = await db.entries.where('start').between(addDays(from, -1), to, true, false).toArray()
  return list.filter((e) => e.end === null || e.end > from)
}

/**
 * Validace podle invariantů (CLAUDE.md, sekce 5). Vrací hlášku, nebo null.
 * fullDay = celodenní nepřítomnost, smí jen do prázdného dne.
 */
export async function validateEntry(d: EntryDraft, opts: { fullDay: boolean; excludeId?: number; settings: Settings }) {
  if (d.type === 'work') {
    if (!d.projectId) return 'Vyber projekt.'
    if (!d.workplaceId) return 'Vyber pracoviště.'
  }
  if (!(d.end > d.start)) return 'Čas Do musí být po čase Od.'

  const now = new Date()
  const others = (await entriesOfDay(d.start)).filter((e) => e.id !== opts.excludeId)

  if (opts.fullDay && others.length > 0) {
    return 'Ten den už má záznamy. Celý den jde zadat jen do prázdného dne, jinak zadej čas Od–Do.'
  }
  const fullDayAbsence = others.find((e) => isFullDay(e, opts.settings))
  if (fullDayAbsence) return `Den je celý vyplněný: ${TYPE_LABELS[fullDayAbsence.type]}.`

  for (const e of others) {
    const eEnd = e.end ?? now
    if (d.start < eEnd && d.end > e.start) {
      const project = e.projectId ? (await db.projects.get(e.projectId))?.name : undefined
      const name = e.type === 'work' ? project ?? 'Práce' : TYPE_LABELS[e.type]
      return `Překrývá se se záznamem ${name} ${formatClock(e.start)}–${e.end ? formatClock(e.end) : 'teď'}.`
    }
  }
  return null
}

export async function saveEntry(d: EntryDraft, id?: number) {
  const now = new Date()
  const data = {
    type: d.type,
    projectId: d.type === 'work' ? d.projectId : undefined,
    workplaceId: d.type === 'work' ? d.workplaceId : undefined,
    start: d.start,
    end: d.end,
    note: d.note?.trim() || undefined,
    updatedAt: now,
  }
  if (id) {
    await db.entries.update(id, data)
    return id
  }
  const newId = await db.entries.add({ ...data, createdAt: now } as Entry)
  if (d.type === 'work' && d.workplaceId) await db.settings.update('settings', { lastWorkplaceId: d.workplaceId })
  return newId
}
