import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { byRisk, coverage, SEVERITY_LABEL } from '../lib/derive'
import type { DashboardData } from '../lib/types'

const C = 280
const GAP = 1.6 // degrees between segments
const STEP = 36

const rad = (deg: number) => ((deg - 90) * Math.PI) / 180
const pt = (r: number, deg: number): [number, number] => [C + r * Math.cos(rad(deg)), C + r * Math.sin(rad(deg))]

/** Annular sector between two radii and two angles. */
function sector(r0: number, r1: number, a0: number, a1: number) {
  const [x0, y0] = pt(r1, a0)
  const [x1, y1] = pt(r1, a1)
  const [x2, y2] = pt(r0, a1)
  const [x3, y3] = pt(r0, a0)
  return `M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`
}

/**
 * The OWASP wheel: one wedge per category. Inside, a stack of blocks (one per finding, coloured by severity) grows
 * outward; the outer ring is the share of that category's Juice Shop challenges solved.
 */
export function OwaspWheel({ data }: { data: DashboardData }) {
  const navigate = useNavigate()
  const rows = coverage(data)
  const [hover, setHover] = useState<string | null>(null)
  const active = rows.find((r) => r.code === hover)

  return (
    <figure className="wheel">
      <div className="wheel__chart">
      <svg viewBox={`0 0 ${C * 2} ${C * 2}`} role="group" aria-label="Evidence and challenge progress per OWASP category">
        <circle cx={C} cy={C} r="86" className="wheel__hub" />
        {rows.map((r, i) => {
          const a0 = i * STEP + GAP
          const a1 = (i + 1) * STEP - GAP
          const finds = [...r.findings].sort(byRisk)
          const mid = (a0 + a1) / 2
          const [lx, ly] = pt(256, mid)
          const share = r.total ? r.solved / r.total : 0
          return (
            <g
              key={r.code}
              className={`wheel__seg${hover === r.code ? ' is-hover' : ''}${finds.length ? ' has-evidence' : ''}`}
              tabIndex={0}
              role="link"
              aria-label={`${r.code} ${r.name}: ${finds.length} findings, ${r.solved} of ${r.total} challenges solved`}
              onPointerEnter={() => setHover(r.code)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(r.code)}
              onBlur={() => setHover(null)}
              onClick={() => navigate(`/findings?owasp=${r.code}`)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  navigate(`/findings?owasp=${r.code}`)
                }
              }}
            >
              <path d={sector(92, 214, a0, a1)} className="wheel__zone" />
              {finds.map((f, k) => (
                <path
                  key={f.id}
                  d={sector(98 + k * 21, 115 + k * 21, a0 + 1.4, a1 - 1.4)}
                  className={`wheel__block sev-${f.severity}`}
                  style={{ animationDelay: `${i * 40 + k * 70}ms` }}
                >
                  <title>{`${f.id} · ${SEVERITY_LABEL[f.severity]} ${f.cvssScore ?? ''}`}</title>
                </path>
              ))}
              <path d={sector(222, 236, a0, a1)} className="wheel__track" />
              {share > 0 && <path d={sector(222, 236, a0, a0 + (a1 - a0) * share)} className="wheel__fill" />}
              <text x={lx} y={ly} className="wheel__code" textAnchor="middle" dominantBaseline="middle">
                {r.code}
              </text>
            </g>
          )
        })}
        <text x={C} y={C - 6} className="wheel__total" textAnchor="middle">{data.findings.length}</text>
        <text x={C} y={C + 20} className="wheel__unit" textAnchor="middle">findings</text>
      </svg>
      </div>
      <div className="wheel__side">
        <ol className="wheel__legend">
          {rows.map((r) => (
            <li key={r.code} className={hover === r.code ? 'is-hover' : undefined}>
              <button
                type="button"
                onPointerEnter={() => setHover(r.code)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(r.code)}
                onBlur={() => setHover(null)}
                onClick={() => navigate(`/findings?owasp=${r.code}`)}
              >
                <span className="wheel__legend-code">{r.code}</span>
                <span className="wheel__legend-name">{r.name}</span>
                <span className="wheel__legend-n num">{r.findings.length}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="muted wheel__hint" aria-live="polite">
          {active
            ? `${active.code}: ${active.findings.length - active.writeups} Juice Shop ${active.findings.length - active.writeups === 1 ? 'finding' : 'findings'} from ${active.solved} of ${active.total} challenges solved${active.writeups ? `, plus ${active.writeups} PortSwigger` : ''}.`
            : 'Each block is one finding; a taller stack means more evidence. The outer arc is challenges solved.'}
        </p>
      </div>
    </figure>
  )
}
