import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from './db'
import { parseBackup } from './backup'

const sample = {
  app: 'track-it',
  version: 1,
  exportedAt: '2026-11-28T10:00:00.000Z',
  projects: [{ id: 1, name: 'Haptika', color: '#3E5C76', archived: false, createdAt: '2026-11-01T08:00:00.000Z' }],
  workplaces: [{ id: 1, name: 'Homeoffice', archived: false }],
  entries: [
    { id: 1, type: 'work', projectId: 1, workplaceId: 1, start: '2026-11-27T07:00:00.000Z', end: '2026-11-27T11:00:00.000Z', createdAt: '2026-11-27T07:00:00.000Z', updatedAt: '2026-11-27T11:00:00.000Z' },
    { id: 2, type: 'work', projectId: 1, workplaceId: 1, start: '2026-11-28T07:00:00.000Z', end: null, createdAt: '2026-11-28T07:00:00.000Z', updatedAt: '2026-11-28T07:00:00.000Z' },
  ],
  settings: { id: 'settings', dailyNetHours: 7.5, lunchMinutes: 30, lunchThresholdHours: 6, overtimePeriod: 'quarter' },
}

describe('Záloha JSON', () => {
  it('převede data zpět na Date a zachová běžící záznam', () => {
    const b = parseBackup(JSON.stringify(sample))
    expect(b.entries[0].start).toBeInstanceOf(Date)
    expect(b.entries[0].start.toISOString()).toBe('2026-11-27T07:00:00.000Z')
    expect(b.entries[1].end).toBeNull()
    expect(b.projects[0].createdAt).toBeInstanceOf(Date)
    expect(b.settings.dailyNetHours).toBe(7.5)
  })

  it('doplní chybějící nastavení výchozími hodnotami', () => {
    const b = parseBackup(JSON.stringify({ ...sample, settings: undefined }))
    expect(b.settings).toEqual(DEFAULT_SETTINGS)
  })

  it('odmítne cizí nebo poškozený soubor', () => {
    expect(() => parseBackup('není json')).toThrow('Soubor není platný JSON.')
    expect(() => parseBackup('{"app":"jina"}')).toThrow('Tohle není záloha z Track-it.')
    expect(() => parseBackup(JSON.stringify({ ...sample, entries: 'x' }))).toThrow('Záloha je neúplná.')
    expect(() => parseBackup(JSON.stringify({ ...sample, version: 99 }))).toThrow('novější verze')
  })

  it('odmítne zálohu se dvěma běžícími záznamy', () => {
    const two = { ...sample, entries: [sample.entries[1], { ...sample.entries[1], id: 3 }] }
    expect(() => parseBackup(JSON.stringify(two))).toThrow('víc běžících')
  })
})
