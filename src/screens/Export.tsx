import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, endOfMonth, format, startOfDay, startOfMonth } from 'date-fns'
import { cs } from 'date-fns/locale'
import { db } from '../db/db'
import { FormBar } from '../components/FormBar'
import { buildCsv, decimalHours } from '../lib/csv'
import { quarterOf } from '../lib/overtime'
import { showToast } from '../lib/toast'
import { shareFile } from '../lib/share'
import { go } from '../router'

type Period = 'month' | 'quarter' | 'year' | 'custom'

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const parse = (v: string) => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d) }

/** Flow 5: Export CSV → výběr období → Sdílet (Web Share API), záložně stažení souboru. */
export function Export({ month, initialPeriod = 'month' }: { month: Date; initialPeriod?: Period }) {
  const q = quarterOf(month)
  const [period, setPeriod] = useState<Period>(initialPeriod)
  const [customFrom, setCustomFrom] = useState(ymd(startOfMonth(month)))
  const [customTo, setCustomTo] = useState(ymd(endOfMonth(month)))

  const [from, to] = useMemo((): [Date, Date] => {
    if (period === 'month') return [startOfMonth(month), endOfMonth(month)]
    if (period === 'quarter') return [q.start, q.end]
    if (period === 'year') return [new Date(month.getFullYear(), 0, 1), new Date(month.getFullYear(), 11, 31)]
    return [parse(customFrom), parse(customTo)]
  }, [period, month, q.start, q.end, customFrom, customTo])
  const valid = !isNaN(from.getTime()) && !isNaN(to.getTime()) && from <= to

  const entries = useLiveQuery(
    () => (valid ? db.entries.where('start').between(startOfDay(from), addDays(startOfDay(to), 1), true, false).toArray() : []),
    [from.getTime(), to.getTime(), valid],
  )
  const projects = useLiveQuery(() => db.projects.toArray())
  const workplaces = useLiveQuery(() => db.workplaces.toArray())

  const finished = (entries ?? []).filter((e) => e.end !== null)
  const totalMs = finished.reduce((s, e) => s + (e.end!.getTime() - e.start.getTime()), 0)
  const monthLabel = format(month, 'LLLL yyyy', { locale: cs })
  const fileName = period === 'month'
    ? `track-it_${format(month, 'yyyy-MM')}.csv`
    : period === 'quarter'
      ? `track-it_${q.start.getFullYear()}-Q${q.index}.csv`
      : period === 'year'
        ? `track-it_${month.getFullYear()}.csv`
        : `track-it_${ymd(from)}_${ymd(to)}.csv`

  const share = async () => {
    if (!entries || !projects || !workplaces || !valid) return
    const csv = buildCsv(entries, new Map(projects.map((p) => [p.id, p])), new Map(workplaces.map((w) => [w.id, w])))
    const result = await shareFile(new File([csv], fileName, { type: 'text/csv' }))
    if (result === 'downloaded') showToast('Soubor stažen')
  }

  return (
    <main className="screen screen--full">
      <FormBar left={<button className="text-btn" onClick={() => go('/analyzuj')}>Zrušit</button>} title="Export CSV" />

      <div className="section">
        <span className="label">Období</span>
        <div className="pills">
          <button className={`pill ${period === 'month' ? 'pill--on' : ''}`} aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>
            {monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}
          </button>
          <button className={`pill ${period === 'quarter' ? 'pill--on' : ''}`} aria-pressed={period === 'quarter'} onClick={() => setPeriod('quarter')}>
            Q{q.index} {q.start.getFullYear()}
          </button>
          <button className={`pill ${period === 'year' ? 'pill--on' : ''}`} aria-pressed={period === 'year'} onClick={() => setPeriod('year')}>
            Rok {month.getFullYear()}
          </button>
          <button className={`pill ${period === 'custom' ? 'pill--on' : ''}`} aria-pressed={period === 'custom'} onClick={() => setPeriod('custom')}>
            Vlastní
          </button>
        </div>
      </div>

      {period === 'custom' && (
        <div className="time-range">
          <label className="time-field">
            <span className="time-box__label">Od</span>
            <input type="date" className="time-field__input date-input" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
          </label>
          <span className="muted">–</span>
          <label className="time-field">
            <span className="time-box__label">Do</span>
            <input type="date" className="time-field__input date-input" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
          </label>
        </div>
      )}

      <div className="export-summary">
        {valid ? (
          <>
            <span className="export-summary__range">{format(from, 'd. M. yyyy')} – {format(to, 'd. M. yyyy')}</span>
            <span className="muted">
              {finished.length} {finished.length === 1 ? 'záznam' : finished.length >= 2 && finished.length <= 4 ? 'záznamy' : 'záznamů'} · {decimalHours(totalMs)} h
            </span>
          </>
        ) : (
          <span className="error">Datum Od musí být nejpozději v den Do.</span>
        )}
      </div>

      <span className="hint">
        Sloupce: datum, typ, projekt, pracoviště, od, do, hodiny, poznámka. Hodiny jsou délka záznamu, oběd se v exportu neodečítá. Běžící záznam se nevyexportuje.
      </span>

      <button className="btn-main" disabled={!valid || !entries || finished.length === 0} onClick={share}>
        <span className="btn-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>
          Sdílet
        </span>
      </button>
      <span className="hint export-fallback">Když zařízení sdílení neumí, soubor se stáhne.</span>
    </main>
  )
}
