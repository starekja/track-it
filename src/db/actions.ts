import { db, type Project, type Workplace } from './db'

const norm = (s: string) => s.trim().toLocaleLowerCase('cs')

/** Vrací chybovou hlášku, nebo null, když je název v pořádku. */
export async function validateProjectName(name: string, id?: number): Promise<string | null> {
  if (!name.trim()) return 'Zadej název projektu.'
  const all = await db.projects.toArray()
  if (all.some((p) => p.id !== id && norm(p.name) === norm(name))) return 'Projekt s tímto názvem už existuje.'
  return null
}

export async function validateWorkplaceName(name: string, id?: number): Promise<string | null> {
  if (!name.trim()) return 'Zadej název pracoviště.'
  const all = await db.workplaces.toArray()
  if (all.some((w) => w.id !== id && norm(w.name) === norm(name))) return 'Pracoviště s tímto názvem už existuje.'
  return null
}

export async function saveProject(data: Pick<Project, 'name' | 'color'>, id?: number) {
  const name = data.name.trim()
  if (id) await db.projects.update(id, { name, color: data.color })
  else await db.projects.add({ name, color: data.color, archived: false, createdAt: new Date() } as Project)
}

export async function saveWorkplace(name: string, id?: number) {
  if (id) await db.workplaces.update(id, { name: name.trim() })
  else await db.workplaces.add({ name: name.trim(), archived: false } as Workplace)
}

export const projectEntryCount = (projectId: number) =>
  db.entries.where('projectId').equals(projectId).count()

/** Smazat jde jen projekt bez záznamů (invariant v CLAUDE.md, sekce 5). */
export async function deleteProject(id: number) {
  await db.transaction('rw', db.projects, db.entries, async () => {
    if ((await projectEntryCount(id)) > 0) throw new Error('Projekt má záznamy, lze ho jen archivovat.')
    await db.projects.delete(id)
  })
}

export const setProjectArchived = (id: number, archived: boolean) => db.projects.update(id, { archived })
export const setWorkplaceArchived = (id: number, archived: boolean) => db.workplaces.update(id, { archived })
