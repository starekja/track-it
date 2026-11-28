import { db, DEFAULT_SETTINGS, type Entry, type Project, type Settings, type Workplace } from './db'

// Záloha a obnova všech dat jako JSON (CLAUDE.md 6.4). Data žijí jen v telefonu.

export const BACKUP_APP = 'track-it'
export const BACKUP_VERSION = 1

export interface Backup {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  projects: Project[]
  workplaces: Workplace[]
  entries: Entry[]
  settings: Settings
}

export async function createBackup(): Promise<Backup> {
  return db.transaction('r', db.projects, db.workplaces, db.entries, db.settings, async () => ({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    projects: await db.projects.toArray(),
    workplaces: await db.workplaces.toArray(),
    entries: await db.entries.toArray(),
    settings: (await db.settings.get('settings')) ?? DEFAULT_SETTINGS,
  }))
}

const toDate = (v: unknown, field: string): Date => {
  const d = new Date(v as string)
  if (typeof v !== 'string' || isNaN(d.getTime())) throw new Error(`Neplatné datum v poli ${field}.`)
  return d
}

/** Načte a zkontroluje zálohu. Vyhodí chybu s českou hláškou, když soubor nesedí. */
export function parseBackup(text: string): Backup {
  let raw: Record<string, unknown>
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Soubor není platný JSON.')
  }
  if (raw?.app !== BACKUP_APP) throw new Error('Tohle není záloha z Track-it.')
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION) throw new Error('Záloha je z novější verze aplikace.')
  if (!Array.isArray(raw.projects) || !Array.isArray(raw.workplaces) || !Array.isArray(raw.entries)) {
    throw new Error('Záloha je neúplná.')
  }
  const projects = (raw.projects as Project[]).map((p) => ({ ...p, createdAt: toDate(p.createdAt, 'projekt') }))
  const entries = (raw.entries as Entry[]).map((e) => ({
    ...e,
    start: toDate(e.start, 'záznam'),
    end: e.end === null ? null : toDate(e.end, 'záznam'),
    createdAt: toDate(e.createdAt, 'záznam'),
    updatedAt: toDate(e.updatedAt, 'záznam'),
  }))
  if (entries.filter((e) => e.end === null).length > 1) throw new Error('Záloha má víc běžících záznamů.')
  return {
    app: BACKUP_APP,
    version: raw.version,
    exportedAt: String(raw.exportedAt ?? ''),
    projects,
    workplaces: raw.workplaces as Workplace[],
    entries,
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings as Partial<Settings>), id: 'settings' },
  }
}

/** Obnova: nahradí všechna data v telefonu obsahem zálohy (v jedné transakci). */
export async function restoreBackup(b: Backup) {
  await db.transaction('rw', db.projects, db.workplaces, db.entries, db.settings, async () => {
    await Promise.all([db.projects.clear(), db.workplaces.clear(), db.entries.clear(), db.settings.clear()])
    await db.projects.bulkAdd(b.projects)
    await db.workplaces.bulkAdd(b.workplaces)
    await db.entries.bulkAdd(b.entries)
    await db.settings.add(b.settings)
  })
}

export const backupFileName = (d = new Date()) =>
  `track-it-zaloha_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`
