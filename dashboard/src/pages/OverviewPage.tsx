import { useState, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useData } from '../lib/data'
import { byRisk, countBy, coverage, memberName, SEVERITIES, SEVERITY_LABEL, solvedKeys, STATUS_LABEL } from '../lib/derive'
import { plural, relativeTime } from '../lib/format'
import type { Finding } from '../lib/types'
import { Marker, markerLabel } from '../components/Marker'
import { SeverityBadge, SeverityGlyph } from '../components/Severity'
import { ChallengeCells } from '../components/ChallengeCells'
import { ActivityItem } from '../components/ActivityItem'
import { EmptyState, Section } from '../components/ui'

export function OverviewPage() {
  const data = useData()
  const rows = coverage(data)
  const withEvidence = rows.filter((r) => r.findings.length > 0).length
  const solved = solvedKeys(data)
  const counts = countBy(data.findings, (f) => f.severity)
  const reviewed = data.findings.filter((f) => f.status === 'reviewed').length
  const ordered = [...data.findings].sort(byRisk)
  const [active, setActive] = useState<Finding | null>(null)
  const shown = active ?? ordered[0] ?? null

  // The lamp follows the pointer across the floor (CSS reads --mx / --my).
  const lamp = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - box.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - box.top}px`)
  }

  let order = 0

  return (
    <>
      <header className="scene-head">
        <h1>
          {plural(data.findings.length, 'piece')} of evidence in <em>{withEvidence} of 10</em> OWASP categories
        </h1>
        <p>
          OWASP Juice Shop v{data.juiceShopVersion}, assessed against the OWASP Top 10:2025.
          {reviewed > 0 && ` ${plural(reviewed, 'finding')} reproduced by a second member.`}
        </p>
      </header>

      <div className="scene">
        <div className="floor" onPointerMove={lamp}>
          <ol className="floor__zones">
            {rows.map((r) => (
              <li key={r.code} className={`zone${r.findings.length ? ' has-evidence' : ''}`}>
                <Link to={`/findings?owasp=${r.code}`} className="zone__label">
                  <span className="zone__code">{r.code}</span>
                  <span className="zone__name">{r.name}</span>
                </Link>
                <div className="zone__markers">
                  {[...r.findings].sort(byRisk).map((f) => (
                    <Link
                      key={f.id}
                      to={`/findings/${f.id}`}
                      className={`zone__marker${shown?.id === f.id ? ' is-shown' : ''}`}
                      style={{ animationDelay: `${120 + order++ * 90}ms` }}
                      aria-label={`${f.id}: ${f.title}. ${SEVERITY_LABEL[f.severity]}`}
                      onPointerEnter={() => setActive(f)}
                      onFocus={() => setActive(f)}
                    >
                      <Marker severity={f.severity} label={markerLabel(f.id)} />
                      <span className="zone__marker-id mono">{f.id.slice(0, 2)}</span>
                    </Link>
                  ))}
                  {r.findings.length === 0 && <span className="zone__none">No evidence yet</span>}
                </div>
                <span className="zone__foot">
                  <span className="zone__tally">
                    <span className="num">{r.findings.length - r.writeups}</span> {r.findings.length - r.writeups === 1 ? 'finding' : 'findings'} ·{' '}
                    <span className="num" title="Juice Shop challenges solved. One finding can cover several challenges.">{r.solved}/{r.total}</span> solved
                    {r.writeups > 0 && <span className="zone__ps"> + {r.writeups} PortSwigger</span>}
                  </span>
                  <span>{r.owners.map((id) => memberName(data, id)).join(', ')}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        {shown && (
          <aside className="tag" aria-live="polite" key={shown.id}>
            <span className="tag__hole" aria-hidden="true" />
            <p className="tag__id mono">{shown.id}</p>
            <h2>{shown.title}</h2>
            <SeverityBadge severity={shown.severity} score={shown.cvssScore} />
            {shown.evidence[0] && (
              <figure className="photo">
                <img src={shown.evidence[0]} alt={`Evidence screenshot for ${shown.id}`} />
              </figure>
            )}
            <dl>
              <div><dt>Target</dt><dd>{shown.target}</dd></div>
              <div><dt>Collected by</dt><dd>{shown.testerId ? memberName(data, shown.testerId) : shown.tester}</dd></div>
              <div><dt>Status</dt><dd>{STATUS_LABEL[shown.status]}</dd></div>
            </dl>
            <Link to={`/findings/${shown.id}`} className="tag__open">
              Open the case file <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </aside>
        )}
      </div>

      <div className="readout">
        <section aria-labelledby="ov-severity">
          <h2 id="ov-severity">Severity of the evidence</h2>
          <div className="spectrum" role="img" aria-label={SEVERITIES.map((s) => `${counts[s] ?? 0} ${s}`).join(', ')}>
            {SEVERITIES.filter((s) => counts[s]).map((s) => (
              <span key={s} className={`spectrum__seg sev-${s}`} style={{ flexGrow: counts[s] }} />
            ))}
          </div>
          <ul className="spectrum__legend">
            {SEVERITIES.map((s) => (
              <li key={s} className={counts[s] ? undefined : 'is-zero'}>
                <Link to={`/findings?severity=${s}`}>
                  <SeverityGlyph severity={s} /> {SEVERITY_LABEL[s]} <span className="num">{counts[s] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ov-challenges">
          <h2 id="ov-challenges">
            <span className="num">{solved.size}</span> of <span className="num">{data.challenges.length}</span> Juice Shop challenges solved
          </h2>
          <ChallengeCells challenges={data.challenges} solved={solved} />
          <p className="muted">One cell per challenge, grouped by OWASP category. Lit cells are solved.</p>
        </section>
      </div>

      <Section title="Latest in the log" id="latest-log" meta={<Link to="/activity" className="text-link">Full activity log</Link>}>
        {data.activity.length === 0 ? (
          <EmptyState title="Nothing has happened yet">Solved challenges, findings and reviews appear here after a push.</EmptyState>
        ) : (
          <ul className="activity">
            {data.activity.slice(0, 5).map((e, i) => (
              <ActivityItem key={i} event={e} relative={relativeTime(e.date)} />
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
