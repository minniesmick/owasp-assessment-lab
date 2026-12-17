import type { Finding } from '../lib/types'

/** [label, key, ordered values from harmless to dangerous, with readable names] */
export const METRICS: [string, string, [string, string][]][] = [
  ['Reach', 'AV', [['P', 'Physical'], ['L', 'Local'], ['A', 'Adjacent network'], ['N', 'Over the internet']]],
  ['Complexity', 'AC', [['H', 'Hard'], ['L', 'Easy']]],
  ['Account needed', 'PR', [['H', 'Admin'], ['L', 'Any account'], ['N', 'None']]],
  ['Victim must act', 'UI', [['R', 'Yes'], ['N', 'No']]],
  ['Spreads beyond', 'S', [['U', 'Stays in place'], ['C', 'Spreads']]],
  ['Reads secrets', 'C', [['N', 'No'], ['L', 'Some'], ['H', 'Everything']]],
  ['Changes data', 'I', [['N', 'No'], ['L', 'Some'], ['H', 'Everything']]],
  ['Takes it down', 'A', [['N', 'No'], ['L', 'Some'], ['H', 'Yes']]],
]

const BANDS: [number, number, string][] = [
  [0, 3.9, 'low'],
  [3.9, 6.9, 'medium'],
  [6.9, 8.9, 'high'],
  [8.9, 10, 'critical'],
]

const GAX = 130
const GAY = 130
const gp = (r: number, score: number): [number, number] => {
  const a = Math.PI * (1 - score / 10)
  return [GAX + r * Math.cos(a), GAY - r * Math.sin(a)]
}
const band = (from: number, to: number, r0: number, r1: number) => {
  const [a, b] = [gp(r1, from), gp(r1, to)]
  const [c, d] = [gp(r0, to), gp(r0, from)]
  return `M${a[0]} ${a[1]} A${r1} ${r1} 0 0 1 ${b[0]} ${b[1]} L${c[0]} ${c[1]} A${r0} ${r0} 0 0 0 ${d[0]} ${d[1]}Z`
}

/** "CVSS:3.1/AV:N/..." becomes { AV: 'N', ... }. */
export const parseVector = (vector: string | null | undefined): Record<string, string> =>
  Object.fromEntries(
    (vector ?? '')
      .replace(/^CVSS:3\.1\//, '')
      .split('/')
      .map((p) => p.split(':') as [string, string]),
  )

/** Half-circle gauge of the base score, then the eight CVSS answers as short meters. */
export function CvssVisual({ finding }: { finding: Finding }) {
  const score = finding.cvssScore ?? 0
  const parts = parseVector(finding.cvssVector)

  return (
    <div className="cvssv">
      <figure className={`gauge sev-${finding.severity}`}>
        <svg viewBox="0 0 260 160" role="img" aria-label={`CVSS base score ${score.toFixed(1)} of 10, ${finding.severity}`}>
          {BANDS.map(([from, to, name]) => (
            <path key={name} d={band(from, to, 86, 112)} className={`gauge__band sev-${name}`} />
          ))}
          {[0, 2, 4, 6, 8, 10].map((t) => {
            const [x, y] = gp(124, t)
            return (
              <text key={t} x={x} y={y} className="gauge__tick" textAnchor="middle" dominantBaseline="middle">
                {t}
              </text>
            )
          })}
          <g className="gauge__needle" style={{ ['--turn' as string]: `${-90 + (score / 10) * 180}deg` }}>
            <line x1={GAX} y1={GAY} x2={GAX} y2={GAY - 92} />
            <circle cx={GAX} cy={GAY} r="7" />
          </g>
        </svg>
        <figcaption>
          <strong className="num">{score.toFixed(1)}</strong>
          <span>of 10 · {finding.severity}</span>
        </figcaption>
      </figure>

      <ul className="meters">
        {METRICS.map(([label, key, values]) => {
          const idx = Math.max(0, values.findIndex(([k]) => k === parts[key]))
          const max = values.length - 1
          return (
            <li key={key} className={`meter-row sev-${finding.severity}`}>
              <span className="meter-row__label">{label}</span>
              <span className="meter-row__pips" role="img" aria-label={`${values[idx][1]} (${idx} of ${max})`}>
                {Array.from({ length: max }, (_, i) => (
                  <span key={i} className={i < idx ? 'is-lit' : undefined} style={{ animationDelay: `${i * 90}ms` }} />
                ))}
              </span>
              <span className="meter-row__value">{values[idx][1]}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
