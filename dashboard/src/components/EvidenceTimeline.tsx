import { Link } from 'react-router-dom'
import { byRisk } from '../lib/derive'
import { formatDate } from '../lib/format'
import type { Finding } from '../lib/types'
import { Marker, markerLabel } from './Marker'

const COL = 92
const MARK = 40
const STEP = 34
const PAD = 40

const dayNumber = (iso: string) => Math.floor(new Date(`${iso}T00:00:00Z`).getTime() / 86_400_000)
const short = (iso: string) => formatDate(iso).replace(/ \d{4}$/, '')

/**
 * Findings by the day they were collected. Days without evidence are folded out, and the gap between two
 * columns is written under the axis, so a long quiet stretch never hides the days that matter.
 */
export function EvidenceTimeline({ findings }: { findings: Finding[] }) {
  const dated = findings.filter((f) => f.date).sort((a, b) => a.date.localeCompare(b.date) || byRisk(a, b))
  if (dated.length === 0) return null

  const days = [...new Set(dated.map((f) => f.date))]
  const byDay = new Map(days.map((d) => [d, dated.filter((f) => f.date === d)]))
  const tallest = Math.max(...[...byDay.values()].map((l) => l.length))
  const W = PAD * 2 + days.length * COL
  const H = 24 + MARK + (tallest - 1) * STEP + 62
  const axisY = H - 46
  const cx = (i: number) => PAD + COL / 2 + i * COL

  return (
    <figure className="timeline-viz">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Findings by the day they were collected" style={{ minWidth: `${Math.min(W, 520)}px` }}>
        <line x1={PAD / 2} x2={W - PAD / 2} y1={axisY} y2={axisY} className="timeline-viz__axis" />
        {days.map((d, i) => {
          const gap = i === 0 ? 0 : dayNumber(d) - dayNumber(days[i - 1])
          return (
            <g key={d}>
              <line x1={cx(i)} x2={cx(i)} y1={axisY} y2={axisY + 7} className="timeline-viz__tick" />
              <text x={cx(i)} y={axisY + 24} textAnchor="middle" className="timeline-viz__label">{short(d)}</text>
              <text x={cx(i)} y={axisY + 40} textAnchor="middle" className="timeline-viz__count">
                {byDay.get(d)!.length} {byDay.get(d)!.length === 1 ? 'finding' : 'findings'}
              </text>
              {gap > 1 && (
                <text x={cx(i) - COL / 2} y={axisY - 8} textAnchor="middle" className="timeline-viz__gap">
                  {gap} days
                </text>
              )}
              {byDay.get(d)!.map((f, k) => (
                <Link key={f.id} to={`/findings/${f.id}`} aria-label={`${f.id}, ${formatDate(f.date)}: ${f.title}`}>
                  <svg
                    x={cx(i) - MARK / 2}
                    y={axisY - 6 - MARK - k * STEP}
                    width={MARK}
                    height={MARK}
                    viewBox="0 0 60 60"
                    className="timeline-viz__mark"
                    style={{ animationDelay: `${i * 90 + k * 55}ms` }}
                  >
                    <title>{`${f.id} · ${f.title}`}</title>
                    <Marker severity={f.severity} label={markerLabel(f.id)} size={60} />
                  </svg>
                </Link>
              ))}
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
