import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Database, ExternalLink, User } from 'lucide-react'
import { useData } from '../lib/data'
import { byRisk, SEVERITY_LABEL } from '../lib/derive'
import { partOf, PARTS, reachesDatabase, type PartId } from '../lib/surface'
import type { Finding } from '../lib/types'
import { Marker, markerLabel } from '../components/Marker'
import { SeverityBadge } from '../components/Severity'
import { PageHeader, Section } from '../components/ui'

/** Where on the application the evidence sits: nodes of the system with the findings stood on them. */
export function MapPage() {
  const data = useData()
  const byPart = useMemo(() => {
    const out = new Map<PartId, Finding[]>()
    for (const f of [...data.findings].sort(byRisk)) {
      const id = partOf(f)
      out.set(id, [...(out.get(id) ?? []), f])
    }
    return out
  }, [data.findings])

  const injections = data.findings.filter(reachesDatabase)
  const busiest = [...PARTS].filter((p) => p.id !== 'academy' && p.id !== 'other').sort(
    (a, b) => (byPart.get(b.id)?.length ?? 0) - (byPart.get(a.id)?.length ?? 0),
  )[0]
  const [selected, setSelected] = useState<PartId>(busiest.id)
  const sel = PARTS.find((p) => p.id === selected)!
  const list = byPart.get(selected) ?? []

  const node = (id: PartId, cls: string) => {
    const part = PARTS.find((p) => p.id === id)!
    const items = byPart.get(id) ?? []
    const worst = items[0]?.severity
    return (
      <button
        type="button"
        className={`node node--${cls}${selected === id ? ' is-selected' : ''}${items.length ? ' has-evidence' : ''}${worst ? ` sev-${worst}` : ''}`}
        aria-pressed={selected === id}
        onClick={() => setSelected(id)}
        onPointerEnter={() => setSelected(id)}
      >
        <span className="node__head">
          <strong>{part.label}</strong>
          <span className="node__count num">{items.length}</span>
        </span>
        <span className="node__caption">{part.caption}</span>
        <span className="node__markers" aria-hidden="true">
          {items.map((f, i) => (
            <span key={f.id} className="node__marker" style={{ animationDelay: `${150 + i * 55}ms` }}>
              <Marker severity={f.severity} label={markerLabel(f.id)} size={36} />
            </span>
          ))}
          {items.length === 0 && <span className="node__none">no evidence yet</span>}
        </span>
      </button>
    )
  }

  return (
    <>
      <PageHeader
        title="Where the evidence sits"
        lead={
          <>
            Every finding stood on the part of Juice Shop it was found in. A taller pile of markers means more problems in one
            place; the line into the database carries the {injections.length} injection findings.
          </>
        }
      />

      <div className="atlas">
        <div className="atlas__map">
          <div className="atlas__visitor">
            <User size={22} aria-hidden="true" />
            <strong>Visitor</strong>
            <span>anyone with a browser</span>
          </div>

          <svg className="atlas__wires" viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden="true">
            {[
              'M150 343 C 250 343, 250 98, 340 98',
              'M150 343 C 250 343, 250 259, 340 259',
              'M150 343 C 250 343, 250 420, 340 420',
              'M150 343 C 250 343, 250 581, 340 581',
            ].map((d, i) => (
              <g key={i}>
                <path d={d} className="wire" />
                <path d={d} className="wire wire--flow" />
              </g>
            ))}
            {['M650 259 C 700 259, 700 330, 740 330', 'M650 420 C 700 420, 700 346, 740 346'].map((d) => (
              <g key={d}>
                <path d={d} className="wire wire--db" />
                <path d={d} className="wire wire--db wire--flow" />
              </g>
            ))}
          </svg>

          <div className="atlas__col">
            {node('browser', 'a')}
            {node('identity', 'b')}
            {node('shop', 'c')}
            {node('files', 'd')}
          </div>

          <div className="atlas__db">
            <Database size={24} aria-hidden="true" />
            <strong>Data stores</strong>
            <span>SQLite and MongoDB</span>
            <span className="atlas__db-count num">{injections.length}</span>
            <span className="atlas__db-note">injections reach it</span>
          </div>

          <div className="atlas__side">
            {node('academy', 'e')}
            {node('supply', 'f')}
          </div>
        </div>

        <aside className="atlas__panel" aria-live="polite" key={selected}>
          <h2>{sel.label}</h2>
          <p className="muted">{sel.caption}</p>
          {list.length === 0 ? (
            <p>No finding is placed here yet.</p>
          ) : (
            <ul className="atlas__list">
              {list.map((f) => (
                <li key={f.id}>
                  <Link to={`/findings/${f.id}`}>
                    <span className="mono">{f.id}</span>
                    <span className="atlas__title">{f.title}</span>
                    <SeverityBadge severity={f.severity} score={f.cvssScore} />
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="atlas__legend muted">
            Worst here: {list[0] ? SEVERITY_LABEL[list[0].severity] : 'none'} · placed from each finding’s target address
          </p>
        </aside>
      </div>

      <Section
        title="How the findings chain together"
        id="attack-chain"
        meta={
          <a className="text-link" href="./diagrams/attack-chain.html" target="_blank" rel="noreferrer">
            Open full screen <ExternalLink size={13} aria-hidden="true" />
          </a>
        }
      >
        <p className="chain__lead">
          Five confirmed findings, read in the order an attacker could use them: look around, get in, do damage. The chain is possible,
          it was not run end to end.
        </p>
        <iframe
          className="chain__frame"
          src="./diagrams/attack-chain.html"
          title="Diagram: how the confirmed findings chain into one attack"
          loading="lazy"
          sandbox="allow-scripts allow-same-origin"
        />
      </Section>
    </>
  )
}
