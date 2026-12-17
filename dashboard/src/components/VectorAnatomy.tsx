import { Link } from 'react-router-dom'
import type { Finding } from '../lib/types'
import { METRICS, parseVector } from './CvssVisual'

// From harmless to dangerous: the ramp the bars are coloured with.
const RAMP = ['var(--sev-low)', 'var(--sev-medium)', 'var(--sev-high)', 'var(--sev-critical)']
const rampAt = (i: number, n: number) => RAMP[n <= 1 ? 0 : Math.round((i / (n - 1)) * (RAMP.length - 1))]

/** The eight CVSS answers across all findings: what a typical attack against this application looks like. */
export function VectorAnatomy({ findings }: { findings: Finding[] }) {
  const scored = findings.filter((f) => f.cvssVector)
  const vectors = scored.map((f) => parseVector(f.cvssVector))
  const total = vectors.length || 1

  const rows = METRICS.map(([label, key, values]) => {
    const counts = values.map(([code]) => vectors.filter((v) => v[key] === code).length)
    const top = counts.indexOf(Math.max(...counts))
    return { label, key, values, counts, top }
  })

  /** How many findings gave the most dangerous answer to question `key`. */
  const worst = (key: string) => {
    const r = rows.find((x) => x.key === key)!
    return r.counts[r.counts.length - 1]
  }
  const easiest = worst

  return (
    <div className="anatomy">
      <p className="anatomy__lead">
        Of <strong className="num">{scored.length}</strong> findings,{' '}
        <strong className="num">{easiest('AV')}</strong> can be reached over the internet,{' '}
        <strong className="num">{easiest('AC')}</strong> are easy to carry out,{' '}
        <strong className="num">{easiest('PR')}</strong> need no account and{' '}
        <strong className="num">{easiest('UI')}</strong> need no help from a victim. Reading secrets (
        <strong className="num">{worst('C')}</strong> with full access) and changing data (<strong className="num">{worst('I')}</strong>) are
        the usual payoff; taking the service down is rare (<strong className="num">{worst('A')}</strong>).
      </p>

      <ul className="anatomy__rows">
        {rows.map((r, ri) => (
          <li key={r.key} style={{ animationDelay: `${ri * 60}ms` }}>
            <span className="anatomy__label">{r.label}</span>
            <span
              className="anatomy__bar"
              role="img"
              aria-label={r.values.map(([, name], i) => `${name}: ${r.counts[i]}`).join(', ')}
            >
              {r.values.map(([code, name], i) =>
                r.counts[i] > 0 ? (
                  <span
                    key={code}
                    className="anatomy__seg"
                    style={{ flexGrow: r.counts[i], background: rampAt(i, r.values.length) }}
                    title={`${name}: ${r.counts[i]} of ${total}`}
                  >
                    <span className="num">{r.counts[i]}</span>
                  </span>
                ) : null,
              )}
            </span>
            <span className="anatomy__key">
              {r.values
                .map(([code, name], i) => ({ code, name, n: r.counts[i], i }))
                .filter((x) => x.n > 0)
                .map((x) => (
                  <span key={x.code}>
                    <i style={{ background: rampAt(x.i, r.values.length) }} aria-hidden="true" />
                    {x.name}
                  </span>
                ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="muted anatomy__note">
        Bars count findings. Colour runs from harmless (blue) to dangerous (red) for each question.{' '}
        <Link to="/findings" className="text-link">Open the findings</Link>
      </p>
    </div>
  )
}
