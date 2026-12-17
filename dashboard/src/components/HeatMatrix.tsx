import { Link } from 'react-router-dom'
import { SEVERITIES, SEVERITY_LABEL } from '../lib/derive'
import type { DashboardData, Finding } from '../lib/types'
import { SeverityGlyph } from './Severity'

/** Categories by severity. The cell shade is the number of findings, so the hot spots are easy to see. */
export function HeatMatrix({ findings, owasp }: { findings: Finding[]; owasp: DashboardData['owasp'] }) {
  const cell = (code: string, sev: string) => findings.filter((f) => f.owasp === code && f.severity === sev).length
  const max = Math.max(1, ...owasp.flatMap((o) => SEVERITIES.map((s) => cell(o.code, s))))

  return (
    <div className="table-wrap heat-wrap">
      <table className="heat">
        <caption className="visually-hidden">Number of findings per OWASP category and severity</caption>
        <thead>
          <tr>
            <th scope="col">Category</th>
            {SEVERITIES.map((s) => (
              <th key={s} scope="col" className={`sev-${s}`}>
                <SeverityGlyph severity={s} /> {SEVERITY_LABEL[s]}
              </th>
            ))}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {owasp.map((o) => {
            const total = SEVERITIES.reduce((n, s) => n + cell(o.code, s), 0)
            return (
              <tr key={o.code}>
                <th scope="row">
                  <Link to={`/findings?owasp=${o.code}`}>
                    <span className="heat__code">{o.code}</span> <span className="heat__name">{o.name}</span>
                  </Link>
                </th>
                {SEVERITIES.map((s) => {
                  const n = cell(o.code, s)
                  return (
                    <td key={s} className={`sev-${s}${n ? ' has-n' : ''}`} style={{ ['--heat' as string]: n / max }}>
                      {n > 0 ? <Link to={`/findings?owasp=${o.code}&severity=${s}`} className="num">{n}</Link> : <span className="muted">·</span>}
                    </td>
                  )
                })}
                <td className="num heat__total">{total || <span className="muted">0</span>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
