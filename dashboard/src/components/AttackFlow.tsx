import { useMemo, useState } from 'react'
import { SEVERITY_LABEL, severityRank } from '../lib/derive'
import type { DashboardData, Finding, Severity } from '../lib/types'
import { parseVector } from './CvssVisual'

type Col = 0 | 1 | 2
interface Node { key: string; col: Col; label: string; sub?: string; n: number; y: number; h: number }
interface Flow { from: string; to: string; n: number; sev: Severity; y0: number; y1: number; h: number }

const PR_NODES: [string, string][] = [['N', 'No account'], ['L', 'Any account'], ['H', 'Admin account']]
const IMPACT_NODES: [string, string][] = [['I', 'Changes data'], ['C', 'Reads secrets'], ['A', 'Takes it down'], ['-', 'No direct impact']]
const LEVEL: Record<string, number> = { N: 0, L: 1, H: 2 }

/** The single most serious thing a finding does: highest of integrity, confidentiality, availability. */
function worstImpact(v: Record<string, string>) {
  let best = '-'
  let level = 0
  for (const k of ['I', 'C', 'A']) {
    if ((LEVEL[v[k]] ?? 0) > level) {
      level = LEVEL[v[k]]
      best = k
    }
  }
  return best
}

const W = 1000
const U = 11 // pixels per finding
const GAP = 9
const X = [250, 540, 830]
const BAR = 14

/**
 * Alluvial flow, three columns: OWASP category, what the attacker needs, and what they get. Band width is the number
 * of findings; colour is the most severe finding in the band. Every finding travels exactly once through each column.
 */
export function AttackFlow({ data }: { data: DashboardData }) {
  const [hover, setHover] = useState<string | null>(null)

  const model = useMemo(() => {
    const scored = data.findings.filter((f) => f.cvssVector)
    const rows = scored.map((f) => {
      const v = parseVector(f.cvssVector)
      return { f, cat: f.owasp, pr: v.PR in LEVEL ? v.PR : 'N', imp: worstImpact(v) }
    })

    const catCodes = data.owasp.map((o) => o.code).filter((c) => rows.some((r) => r.cat === c))
    const defs: [Col, string, string, string | undefined][] = [
      ...catCodes.map((c) => [0, c, c, data.owasp.find((o) => o.code === c)!.name] as [Col, string, string, string]),
      ...PR_NODES.filter(([k]) => rows.some((r) => r.pr === k)).map(([k, l]) => [1, `pr:${k}`, l, undefined] as [Col, string, string, undefined]),
      ...IMPACT_NODES.filter(([k]) => rows.some((r) => r.imp === k)).map(([k, l]) => [2, `im:${k}`, l, undefined] as [Col, string, string, undefined]),
    ]

    const colH = (c: Col) => {
      const ns = defs.filter((d) => d[0] === c)
      return ns.reduce((s, d) => s + rows.filter((r) => keyOf(d[1], r)).length * U, 0) + Math.max(0, ns.length - 1) * GAP
    }
    const H = Math.max(colH(0), colH(1), colH(2)) + 64
    const nodes: Node[] = []
    for (const c of [0, 1, 2] as Col[]) {
      const ns = defs.filter((d) => d[0] === c)
      let y = 40 + (H - 64 - colH(c)) / 2
      for (const d of ns) {
        const n = rows.filter((r) => keyOf(d[1], r)).length
        nodes.push({ key: d[1], col: c, label: d[2], sub: d[3], n, y, h: n * U })
        y += n * U + GAP
      }
    }

    const make = (fromCol: Col, pairs: [string, string, Finding][]) => {
      const map = new Map<string, { n: number; sev: Severity }>()
      for (const [a, b, f] of pairs) {
        const k = `${a}>${b}`
        const cur = map.get(k)
        map.set(k, { n: (cur?.n ?? 0) + 1, sev: !cur || severityRank(f.severity) < severityRank(cur.sev) ? f.severity : cur.sev })
      }
      const out = [...map.entries()].map(([k, v]) => ({ from: k.split('>')[0], to: k.split('>')[1], ...v }))
      const order = (key: string) => nodes.findIndex((n) => n.key === key)
      const cursorOut = new Map<string, number>()
      const cursorIn = new Map<string, number>()
      const flows: Flow[] = []
      // stack outgoing bands by the order of their targets, incoming bands by the order of their sources
      for (const fl of [...out].sort((a, b) => order(a.from) - order(b.from) || order(a.to) - order(b.to))) {
        const s = nodes[order(fl.from)]
        flows.push({ ...fl, y0: s.y + (cursorOut.get(fl.from) ?? 0), y1: 0, h: fl.n * U })
        cursorOut.set(fl.from, (cursorOut.get(fl.from) ?? 0) + fl.n * U)
      }
      for (const fl of [...flows].sort((a, b) => order(a.from) - order(b.from) || order(a.to) - order(b.to))) {
        const t = nodes[order(fl.to)]
        fl.y1 = t.y + (cursorIn.get(fl.to) ?? 0)
        cursorIn.set(fl.to, (cursorIn.get(fl.to) ?? 0) + fl.h)
      }
      void fromCol
      return flows
    }

    const flowsA = make(0, rows.map((r) => [r.cat, `pr:${r.pr}`, r.f] as [string, string, Finding]))
    const flowsB = make(1, rows.map((r) => [`pr:${r.pr}`, `im:${r.imp}`, r.f] as [string, string, Finding]))
    return { nodes, flowsA, flowsB, H, rows, total: rows.length }
  }, [data])

  const connected = (f: Flow) => {
    if (!hover) return true
    // a band is lit when it touches the hovered node, or sits on a path through it
    if (f.from === hover || f.to === hover) return true
    const rows = model.rows.filter((r) => keyOf(hover, r))
    return rows.some((r) => (f.from === r.cat && f.to === `pr:${r.pr}`) || (f.from === `pr:${r.pr}` && f.to === `im:${r.imp}`))
  }

  const band = (f: Flow, x0: number, x1: number) => {
    const mx = (x0 + x1) / 2
    return `M${x0} ${f.y0} C${mx} ${f.y0}, ${mx} ${f.y1}, ${x1} ${f.y1} L${x1} ${f.y1 + f.h} C${mx} ${f.y1 + f.h}, ${mx} ${f.y0 + f.h}, ${x0} ${f.y0 + f.h}Z`
  }

  const colTitles = ['Where it lives (OWASP)', 'What the attacker needs', 'What they get']

  return (
    <figure className="flow">
      <div className="flow__scroll">
        <svg viewBox={`0 0 ${W} ${model.H}`} role="group" aria-label="Findings flowing from OWASP category through what the attacker needs to the worst impact">
          {colTitles.map((t, i) => (
            <text key={t} x={i === 0 ? X[0] + BAR : i === 1 ? X[1] + BAR / 2 : X[2]} y="16" textAnchor={i === 0 ? 'end' : i === 1 ? 'middle' : 'start'} className="flow__title">
              {t}
            </text>
          ))}
          {[...model.flowsA, ...model.flowsB].map((f, i) => (
            <path
              key={`${f.from}-${f.to}`}
              d={band(f, f.from.startsWith('pr:') ? X[1] + BAR : X[0] + BAR, f.from.startsWith('pr:') ? X[2] : X[1])}
              className={`flow__band sev-${f.sev}${connected(f) ? '' : ' is-dim'}`}
              style={{ animationDelay: `${(i % 14) * 45}ms` }}
            >
              <title>{`${f.n} ${f.n === 1 ? 'finding' : 'findings'} · worst ${SEVERITY_LABEL[f.sev]}`}</title>
            </path>
          ))}
          {model.nodes.map((n) => {
            const lit = !hover || hover === n.key || [...model.flowsA, ...model.flowsB].some((f) => (f.from === n.key || f.to === n.key) && connected(f))
            return (
              <g
                key={n.key}
                className={`flow__node${hover === n.key ? ' is-hover' : ''}${lit ? '' : ' is-dim'}`}
                tabIndex={0}
                onPointerEnter={() => setHover(n.key)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(n.key)}
                onBlur={() => setHover(null)}
              >
                <rect x={X[n.col]} y={n.y} width={BAR} height={Math.max(n.h, 2)} rx="3" className="flow__bar" />
                {n.col === 0 && (
                  <>
                    <text x={X[0] - 10} y={n.y + n.h / 2 - (n.sub ? 1 : 0)} textAnchor="end" dominantBaseline="middle" className="flow__code">
                      {n.label}
                    </text>
                    {n.sub && n.h >= 20 && (
                      <text x={X[0] - 10} y={n.y + n.h / 2 + 13} textAnchor="end" dominantBaseline="middle" className="flow__sub">
                        {n.sub}
                      </text>
                    )}
                  </>
                )}
                {n.col === 1 && (
                  <g transform={`translate(${X[1] + BAR + 8} ${n.y + n.h / 2})`}>
                    <rect x="0" y="-13" width={n.label.length * 7.4 + 46} height="26" rx="13" className="flow__pill" />
                    <text x="12" y="0" dominantBaseline="middle" className="flow__label">{n.label}</text>
                    <text x={n.label.length * 7.4 + 20} y="0" dominantBaseline="middle" className="flow__count num">{n.n}</text>
                  </g>
                )}
                {n.col === 2 && (
                  <text x={X[2] + BAR + 10} y={n.y + n.h / 2} dominantBaseline="middle" className="flow__label">
                    {n.label} <tspan className="flow__count num">{n.n}</tspan>
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
      <figcaption className="muted">
        {model.total} findings. Band width is the number of findings, colour is the most severe one in the band. Hover a block to follow its findings.
      </figcaption>
    </figure>
  )
}

/** Does this finding row belong to node `key`? */
function keyOf(key: string, r: { cat: string; pr: string; imp: string }) {
  if (key.startsWith('pr:')) return r.pr === key.slice(3)
  if (key.startsWith('im:')) return r.imp === key.slice(3)
  return r.cat === key
}
