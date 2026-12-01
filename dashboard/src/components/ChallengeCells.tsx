import type { Challenge } from '../lib/types'

/** One cell per Juice Shop challenge, lit when any member has solved it. */
export function ChallengeCells({ challenges, solved }: { challenges: Challenge[]; solved: Set<string> }) {
  const sorted = [...challenges].sort((a, b) => a.owasp.localeCompare(b.owasp) || a.difficulty - b.difficulty)
  const lit = sorted.filter((c) => solved.has(c.key)).length
  return (
    <span className="cells" role="img" aria-label={`${lit} of ${sorted.length} challenges solved`}>
      {sorted.map((c) => (
        <span
          key={c.key}
          className={`cells__cell${solved.has(c.key) ? ' is-lit' : ''}`}
          title={`${c.owasp === '-' ? 'Unmapped' : c.owasp} · ${c.name} · difficulty ${c.difficulty}${solved.has(c.key) ? ' · solved' : ''}`}
        />
      ))}
    </span>
  )
}
