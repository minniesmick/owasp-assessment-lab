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
