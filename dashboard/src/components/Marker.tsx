import type { Severity } from '../lib/types'
import { SEVERITY_LABEL } from '../lib/derive'

/** Tent-shaped evidence marker. Colour is severity; the number is the finding's number in its category. */
export function Marker({ severity, label, size = 54 }: { severity: Severity; label: string; size?: number }) {
  return (
    <svg className={`marker sev-${severity}`} width={size} height={size} viewBox="0 0 60 60" role="img" aria-label={`${SEVERITY_LABEL[severity]} marker ${label}`}>
      <ellipse className="marker__shadow" cx="32" cy="54" rx="27" ry="4.5" />
      <path className="marker__side" d="M40 8 56 49 46 53z" />
      <path className="marker__face" d="M16 8h24l6 45H6z" />
      <path className="marker__scale" d="M8.6 45h35.1l.5 4H8z" />
      <path className="marker__ticks" d="M13 45v4M19 45v4M25 45v4M31 45v4M37 45v4" />
      <text className="marker__number" x="27.5" y="36" textAnchor="middle">{label}</text>
    </svg>
  )
}

/** "JS-A05-002" -> "2"; PortSwigger write-ups get a P so they do not repeat a Juice Shop number: "PS-A05-001" -> "P1" */
export const markerLabel = (id: string) => `${id.startsWith('PS') ? 'P' : ''}${Number(id.split('-')[2] ?? 0)}`
