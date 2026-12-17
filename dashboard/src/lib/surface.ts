import type { Finding } from './types'

/**
 * The parts of the target application a finding can sit in. The part is read from the finding's own
 * `target` line, so the map stays true to the repository: nothing is placed by hand.
 */
export type PartId = 'browser' | 'identity' | 'shop' | 'files' | 'supply' | 'academy' | 'other'

export interface Part {
  id: PartId
  label: string
  caption: string
}

export const PARTS: Part[] = [
  { id: 'browser', label: 'Browser app', caption: 'Angular front end, runs in the visitor’s browser' },
  { id: 'identity', label: 'Accounts & sessions', caption: 'Login, registration, password reset, tokens, admin area' },
  { id: 'shop', label: 'Shop API', caption: 'Search, reviews, baskets, feedback, checkout' },
  { id: 'files', label: 'Files & static content', caption: 'Downloads, logs, uploads, metrics, hidden pages' },
  { id: 'supply', label: 'Dependencies & build', caption: 'Libraries, images and the build chain' },
  { id: 'academy', label: 'PortSwigger labs', caption: 'Practice labs outside Juice Shop' },
  { id: 'other', label: 'Other', caption: 'Not placed yet' },
]

const RULES: [PartId, RegExp][] = [
  ['supply', /supply chain|dependenc|package\.json|infrastructure component|build dependency/i],
  ['identity', /password storage|login|jwt|forgot password|whoami|\/api\/users|#\/administration/i],
  ['browser', /#\/search|\bdom\b/i],
  ['files', /\/ftp|support\/logs|\/infrastructure|\/metrics|\/assets|file-upload|privacy-policy|we\/may/i],
  ['shop', /\/rest\/|\/api\/|search|reviews|basket|feedback|captcha|checkout/i],
]

export function partOf(f: Finding): PartId {
  if (f.source === 'portswigger') return 'academy'
  const text = `${f.target} ${f.title}`
  return RULES.find(([, re]) => re.test(text))?.[0] ?? 'other'
}

/** Injection findings reach a database; the map draws them as a line into the data stores. */
export const reachesDatabase = (f: Finding) => f.source === 'juice-shop' && ['CWE-89', 'CWE-943'].includes(f.cwe)
