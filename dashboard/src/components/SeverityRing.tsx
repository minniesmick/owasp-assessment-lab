import { SEVERITIES, SEVERITY_LABEL } from '../lib/derive'
import type { Finding, Severity } from '../lib/types'

/** Donut of a set of findings by severity, with the total in the middle. */
export function SeverityRing({ findings, size = 92 }: { findings: Finding[]; size?: number }) {
  const R = 36
  const C = 2 * Math.PI * R
  const total = findings.length
  const counts = SEVERITIES.map((s) => [s, findings.filter((f) => f.severity === s).length] as [Severity, number])
  let offset = 0
  const label = total === 0 ? 'No findings' : counts.filter(([, n]) => n).map(([s, n]) => `${n} ${SEVERITY_LABEL[s].toLowerCase()}`).join(', ')

  return (
    <svg className="ring" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={label}>
      <circle cx="50" cy="50" r={R} className="ring__track" />
      {total > 0 &&
        counts
          .filter(([, n]) => n > 0)
          .map(([s, n]) => {
            const len = (n / total) * C
            const el = (
              <circle
                key={s}
                cx="50"
                cy="50"
                r={R}
                className={`ring__seg sev-${s}`}
                strokeDasharray={`${Math.max(len - 2.5, 0.5)} ${C}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 50 50)"
              />
            )
            offset += len
            return el
          })}
      <text x="50" y="50" className="ring__n" textAnchor="middle" dominantBaseline="central">{total}</text>
    </svg>
  )
}
