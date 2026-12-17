import { Link, useSearchParams } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { DIAGRAMS } from '../lib/diagrams'
import { useData } from '../lib/data'
import { SeverityGlyph } from './Severity'

/** One interactive diagram at a time, switched with a tab strip. The selection lives in the URL (?diagram=). */
export function DiagramGallery() {
  const data = useData()
  const [params, setParams] = useSearchParams()
  const current = DIAGRAMS.find((d) => d.id === params.get('diagram')) ?? DIAGRAMS[0]
  const used = current.findings.map((id) => data.findings.find((f) => f.id === id)).filter((f) => f != null)

  return (
    <div className="gallery">
      <div className="gallery__tabs" role="tablist" aria-label="Attack diagrams">
        {DIAGRAMS.map((d) => (
          <button
            key={d.id}
            type="button"
            role="tab"
            aria-selected={d.id === current.id}
            className={d.id === current.id ? 'is-active' : undefined}
            onClick={() => {
              const next = new URLSearchParams(params)
              next.set('diagram', d.id)
              setParams(next, { replace: true, preventScrollReset: true })
            }}
          >
            {d.short}
          </button>
        ))}
      </div>

      <div className="gallery__head">
        <p className="chain__lead">{current.blurb}</p>
        <a className="text-link" href={`./diagrams/${current.file}`} target="_blank" rel="noreferrer">
          Open full screen <ExternalLink size={13} aria-hidden="true" />
        </a>
      </div>

      <iframe
        key={current.id}
        className="chain__frame"
        src={`./diagrams/${current.file}`}
        title={`Diagram: ${current.title}`}
        loading="lazy"
        sandbox="allow-scripts allow-same-origin"
      />

      <ul className="gallery__findings" aria-label="Findings in this diagram">
        {used.map((f) => (
          <li key={f.id}>
            <Link to={`/findings/${f.id}`} className={`sev-${f.severity}`} title={f.title}>
              <SeverityGlyph severity={f.severity} />
              <span className="mono">{f.id}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
