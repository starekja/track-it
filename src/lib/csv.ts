import { format } from 'date-fns'
import { TYPE_LABELS, type Entry, type Project, type Workplace } from '../db/db'
import { HOUR } from './time'

// Export pro Excel (CLAUDE.md 6.3): UTF-8 s BOM, oddělovač středník, desetinná čárka, řádky CRLF.

export const CSV_HEADER = ['Datum', 'Typ', 'Projekt', 'Pracoviště', 'Od', 'Do', 'Hodiny', 'Poznámka']
const BOM = '﻿'

/** Pole do CSV: uvozovky, když obsahuje středník, uvozovky nebo konec řádku. */
export function csvField(value: string) {
  return /[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Hodiny desetinně s čárkou, na 2 místa: 4,5 · 8 · 0,25 */
export const decimalHours = (ms: number) =>
  String(Math.round((ms / HOUR) * 100) / 100).replace('.', ',')

/**
 * Sestaví CSV ze záznamů. Běžící záznam (bez konce) se vynechá.
 * Hodiny = délka záznamu (přítomnost); oběd se odečítá za den, ne za záznam.
 */
export function buildCsv(entries: Entry[], projects: Map<number, Project>, workplaces: Map<number, Workplace>) {
  const rows = [...entries]
    .filter((e) => e.end !== null)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .map((e) => [
      format(e.start, 'd.M.yyyy'),
      TYPE_LABELS[e.type],
      e.type === 'work' && e.projectId ? projects.get(e.projectId)?.name ?? '' : '',
      e.type === 'work' && e.workplaceId ? workplaces.get(e.workplaceId)?.name ?? '' : '',
      format(e.start, 'H:mm'),
      format(e.end!, 'H:mm'),
      decimalHours(e.end!.getTime() - e.start.getTime()),
      e.note ?? '',
    ])
  return BOM + [CSV_HEADER, ...rows].map((r) => r.map(csvField).join(';')).join('\r\n') + '\r\n'
}
