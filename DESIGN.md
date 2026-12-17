# Design: the evidence room

The dashboard treats the assessment as an evidence room. Replaces the visual direction in
`.design/dashboard/DESIGN_BRIEF.md`; product rules in `PRODUCT.md` still apply (real data only, no ranking).

## Signature
- Overview floor: ten OWASP zones; each finding is a numbered tent marker. Empty zones stay visible.
- Marker colour is severity. The severity glyph and text label accompany it elsewhere.
- Screenshots carry a forensic scale bar. A finding shows its chain of custody: draft, confirmed, reviewed.

## Colour (OKLCH, `dashboard/src/styles/tokens.css`)
- Dark, default: ultraviolet-indigo ground. Light: cool lightbox white for projectors.
- Violet marks interaction. Critical, high, medium and low colours mean severity only.

## Type
- Archivo variable: wide and heavy for headings, condensed for small labels.
- Martian Mono: finding IDs, CVSS vectors, commit hashes.
- Both are self-hosted through `@fontsource-variable`.

## Motion
- Markers drop onto the floor once. A lamp follows the pointer. The tab pill slides.
- `prefers-reduced-motion` removes the movement and the delays.

## Navigation
- Overview, Coverage, Findings, Risk, Team, Activity. Keys 1 to 6 switch sections.
- Sections are case-file tabs standing on barrier tape. Tape yellow is shell colour, not severity.

## Charts and diagrams (`dashboard/src/styles/viz.css`)
- **Map tab:** the application as a system diagram (visitor, browser app, accounts, shop API, files, dependencies, data
  stores). Each finding stands on the part named in its `target` line (`lib/surface.ts`); the line into the data stores
  carries the injection findings. Narrow screens show the same parts as a stack.
- **OWASP wheel (Coverage):** one wedge per category, one block per finding, outer arc is challenges solved.
- **Heat matrix (Risk):** category by severity, shade is the number of findings.
- **Severity ring (Team):** a member's findings by severity. **Timeline (Activity):** one column per day with evidence.
- **CVSS gauge and meters (finding):** the base score on a half-circle, the eight CVSS answers as short plain-language meters.
- Every number comes from `data.json`; nothing is placed or scored by hand.
- **Weakness-to-payoff flow (Risk):** alluvial chart. OWASP category, what the attacker needs (account), the worst impact; band
  width is the number of findings, colour is the most severe finding in the band. Every finding passes once through each column.
- **Anatomy of a typical attack (Risk):** the eight CVSS answers across all findings as stacked bars, harmless (blue) to dangerous (red).
- **Attack chain (Map):** a workflow diagram made with the archify skill, embedded from `dashboard/public/diagrams/attack-chain.html`.
  It chains five confirmed findings (look around, get in, damage) and is labelled as possible, not run end to end.
- **Diagram gallery (Map):** five archify diagrams under `dashboard/public/diagrams/`, switched with a tab strip and the URL
  (`#/map?diagram=<id>`): attack chain, four ways to become administrator, what a stranger can read, where input turns into a
  command, password-reset takeover. The list and the findings each one shows live in `lib/diagrams.ts`; finding pages link back to the
  diagrams they appear in. Every box is a finding confirmed in the lab; chains are labelled possible, not run end to end.
- **Team and Coverage diagrams:** `team-coverage.html` (who owns which categories, generated from `data.json` as a dated snapshot) and
  `how-coverage.html` (from a solved challenge to a reviewed finding), embedded with `components/DiagramFrame.tsx`.

