import { db, type Entry } from './db'

// Akce timeru. Ukládá se čas startu; uplynulý čas se dopočítává (now − start).

export const getRunning = () => db.entries.filter((e) => e.end === null).first()

/**
 * Flow 1: spustí práci. V jednu chvíli smí běžet nejvýš jeden záznam.
 * startAt = „Pracovně navázat“: start přesně na konci posledního záznamu (ne v budoucnu).
 */
export async function startWork(projectId: number, workplaceId: number, note?: string, startAt?: Date) {
  return db.transaction('rw', db.entries, db.settings, async () => {
    if (await getRunning()) throw new Error('Už běží jiný záznam.')
    const now = new Date()
    const start = startAt && startAt < now ? startAt : now
    // Nesmí se překrývat: žádný ukončený záznam nesmí končit po začátku
    const clash = await db.entries.where('start').below(now).filter((e) => e.end !== null && e.end > start).first()
    if (clash) throw new Error('Překrývá se s jiným záznamem.')
    const id = await db.entries.add({
      type: 'work',
      projectId,
      workplaceId,
      start,
      end: null,
      note: note?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    } as Entry)
    await db.settings.update('settings', { lastWorkplaceId: workplaceId })
    return id
  })
}

/** Flow 3: ukončí běžící záznam. Vrací jeho id (pro „Zpět“). */
export async function stopWork() {
  return db.transaction('rw', db.entries, async () => {
    const running = await getRunning()
    if (!running) return null
    const now = new Date()
    await db.entries.update(running.id, { end: now, updatedAt: now })
    return running.id
  })
}

/** Zpět po ukončení: záznam znovu běží (jen když mezitím nic jiného nespustil). */
export async function undoStop(id: number) {
  return db.transaction('rw', db.entries, async () => {
    if (await getRunning()) return
    await db.entries.update(id, { end: null, updatedAt: new Date() })
  })
}

/** Flow 2: ukončí běžící záznam a spustí jiný projekt se stejným pracovištěm (a poznámkou z dialogu). */
export async function switchProject(projectId: number, note?: string) {
  return db.transaction('rw', db.entries, async () => {
    const running = await getRunning()
    if (!running) throw new Error('Nic neběží.')
    const now = new Date()
    await db.entries.update(running.id, { end: now, updatedAt: now })
    const newId = await db.entries.add({
      type: 'work',
      projectId,
      workplaceId: running.workplaceId,
      note: note?.trim() || undefined,
      start: now,
      end: null,
      createdAt: now,
      updatedAt: now,
    } as Entry)
    return { prevId: running.id, newId }
  })
}

/** Zpět po přepnutí: smaže nový záznam a obnoví původní. */
export async function undoSwitch(prevId: number, newId: number) {
  return db.transaction('rw', db.entries, async () => {
    await db.entries.delete(newId)
    if (await getRunning()) return
    await db.entries.update(prevId, { end: null, updatedAt: new Date() })
  })
}

export const updateNote = (id: number, note: string) =>
  db.entries.update(id, { note: note.trim() || undefined, updatedAt: new Date() })
