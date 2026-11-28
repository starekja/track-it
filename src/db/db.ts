import Dexie, { type EntityTable } from 'dexie'

export type EntryType = 'work' | 'vacation' | 'doctor' | 'sick' | 'comp_leave'

export const TYPE_LABELS: Record<EntryType, string> = {
  work: 'Práce', vacation: 'Dovolená', doctor: 'Lékař', sick: 'Nemoc', comp_leave: 'Náhradní volno',
}

export interface Project {
  id: number
  name: string
  color: string
  archived: boolean
  createdAt: Date
}

export interface Workplace {
  id: number
  name: string
  archived: boolean
}

export interface Entry {
  id: number
  type: EntryType
  projectId?: number
  workplaceId?: number
  start: Date
  end: Date | null // null = běžící timer
  note?: string
  createdAt: Date
  updatedAt: Date
}

export interface Settings {
  id: 'settings'
  dailyNetHours: number
  lunchMinutes: number
  lunchThresholdHours: number
  overtimePeriod: 'quarter'
  lastWorkplaceId?: number
}

export const PROJECT_COLORS = [
  '#111111', '#5C5C5C', '#9A9A9A', '#3E5C76',
  '#6B7F5A', '#A0785A', '#7A5C7A', '#B89B3E',
] as const

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  dailyNetHours: 8,
  lunchMinutes: 30,
  lunchThresholdHours: 6,
  overtimePeriod: 'quarter',
}

export const db = new Dexie('track-it') as Dexie & {
  projects: EntityTable<Project, 'id'>
  workplaces: EntityTable<Workplace, 'id'>
  entries: EntityTable<Entry, 'id'>
  settings: EntityTable<Settings, 'id'>
}

db.version(1).stores({
  projects: '++id, name, archived',
  workplaces: '++id, name, archived',
  entries: '++id, type, projectId, workplaceId, start, end',
  settings: 'id',
})

// První spuštění: výchozí pracoviště a nastavení
db.on('populate', async (tx) => {
  await tx.table('workplaces').bulkAdd([
    { name: 'Homeoffice', archived: false },
    { name: 'Kancelář', archived: false },
  ])
  await tx.table('settings').add(DEFAULT_SETTINGS)
})
