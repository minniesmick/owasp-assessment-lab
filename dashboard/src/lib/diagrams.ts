/**
 * The archify diagrams under public/diagrams/. Each box in a diagram is a finding confirmed in this lab; `findings` lists
 * them so the dashboard can link both ways. Keep it in step with the diagram files.
 */
export interface DiagramInfo {
  id: string
  title: string
  short: string
  file: string
  blurb: string
  findings: string[]
}

export const DIAGRAMS: DiagramInfo[] = [
  {
    id: 'chain',
    title: 'How the findings chain together',
    short: 'Attack chain',
    file: 'attack-chain.html',
    blurb: 'Six confirmed findings in the order an attacker could use them: look around, get in, do damage. The chain is possible, it was not run end to end.',
    findings: ['JS-A09-001', 'JS-A05-004', 'JS-A05-002', 'JS-A03-005', 'JS-A01-001', 'JS-A05-003'],
  },
  {
    id: 'admin',
    title: 'Four ways to become administrator',
    short: 'Ways to admin',
    file: 'admin-paths.html',
    blurb: 'Four different findings each end in an admin session, so fixing one still leaves three open.',
    findings: ['JS-A07-001', 'JS-A05-002', 'JS-A06-002', 'JS-A03-005', 'JS-A01-001'],
  },
  {
    id: 'stranger',
    title: 'What a stranger can read',
    short: 'Open to anyone',
    file: 'stranger-reads.html',
    blurb: 'Five public addresses, three missing controls, and what each one gives away without an account.',
    findings: ['JS-A09-001', 'JS-A09-002', 'JS-A04-001', 'JS-A02-002', 'JS-A10-001', 'JS-A09-003'],
  },
  {
    id: 'input',
    title: 'Where input turns into a command',
    short: 'Input to command',
    file: 'input-to-command.html',
    blurb: 'Four inputs of the shop and the place each one ends up running: an SQL query, a NoSQL update, the browser page, a YAML parser.',
    findings: ['JS-A05-002', 'JS-A05-004', 'JS-A05-003', 'JS-A08-001', 'JS-A05-001'],
  },
  {
    id: 'reset',
    title: 'Taking over an account through Forgot password',
    short: 'Password reset',
    file: 'reset-takeover.html',
    blurb: 'The security answer is public knowledge, so the reset flow hands the account to anyone who looks it up.',
    findings: ['JS-A07-002', 'JS-A07-003'],
  },
]

export const diagramsFor = (findingId: string) => DIAGRAMS.filter((d) => d.findings.includes(findingId))
