import { describe, expect, it } from 'vitest'
import type { Entry, Project, Workplace } from '../db/db'
import { buildCsv, csvField, decimalHours } from './csv'
import { HOUR, MIN } from './time'

const d = (day: number, h: number, m = 0) => new Date(2026, 10, day, h, m)
const e = (id: number, x: Partial<Entry>): Entry =>
  ({ id, type: 'work', start: d(27, 8), end: d(27, 12), createdAt: d(27, 8), updatedAt: d(27, 8), ...x }) as Entry
const projects = new Map<number, Project>([[1, { id: 1, name: 'Ovladače interiéru', color: '#111', archived: true, createdAt: d(1, 0) }]])
const workplaces = new Map<number, Workplace>([[1, { id: 1, name: 'Kancelář', archived: false }]])

describe('CSV export', () => {
  it('začíná BOM a má hlavičku se středníky', () => {
    const csv = buildCsv([], projects, workplaces)
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv.slice(1)).toBe('Datum;Typ;Projekt;Pracoviště;Od;Do;Hodiny;Poznámka\r\n')
  })

  it('řádek práce i nepřítomnosti, seřazeno podle času, běžící vynechán', () => {
    const csv = buildCsv([
      e(2, { type: 'vacation', start: d(26, 8), end: d(26, 16) }),
      e(1, { projectId: 1, workplaceId: 1, start: d(27, 8), end: d(27, 12, 30), note: 'Revize vzorků' }),
      e(3, { projectId: 1, workplaceId: 1, start: d(27, 13), end: null }),
    ], projects, workplaces)
    const lines = csv.slice(1).split('\r\n')
    expect(lines[1]).toBe('26.11.2026;Dovolená;;;8:00;16:00;8;')
    expect(lines[2]).toBe('27.11.2026;Práce;Ovladače interiéru;Kancelář;8:00;12:30;4,5;Revize vzorků')
    expect(lines).toHaveLength(4) // hlavička, 2 řádky, prázdný konec
  })

  it('pole se středníkem, uvozovkami a novým řádkem dá do uvozovek', () => {
    expect(csvField('a;b')).toBe('"a;b"')
    expect(csvField('řekl "ne"')).toBe('"řekl ""ne"""')
    expect(csvField('1\n2')).toBe('"1\n2"')
    expect(csvField('obyčejný text')).toBe('obyčejný text')
  })

  it('hodiny desetinně s čárkou', () => {
    expect(decimalHours(8 * HOUR)).toBe('8')
    expect(decimalHours(4 * HOUR + 30 * MIN)).toBe('4,5')
    expect(decimalHours(20 * MIN)).toBe('0,33')
  })
})
