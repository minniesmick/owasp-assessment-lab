import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Crosshair, FolderOpen, Grid3x3, History, MapPin, Moon, Network, Radar, Sun, Users } from 'lucide-react'
import { useDataState } from '../lib/data'
import { daysSince, relativeTime } from '../lib/format'
import { setTheme, type Theme } from '../lib/theme'

const TABS = [
  { to: '/overview', label: 'Overview', Icon: MapPin },
  { to: '/map', label: 'Map', Icon: Radar },
  { to: '/coverage', label: 'Coverage', Icon: Grid3x3 },
  { to: '/findings', label: 'Findings', Icon: FolderOpen },
  { to: '/risk', label: 'Risk', Icon: Crosshair },
  { to: '/team', label: 'Team', Icon: Users },
  { to: '/activity', label: 'Activity', Icon: History },
]

export function TopBar() {
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <NavLink to="/overview" className="brand" aria-label="OWASP Assessment Lab — home">
          <BrandMark />
          <span className="brand__name">OWASP Assessment Lab</span>
        </NavLink>
        <Tabs />
        <div className="topbar__end">
          <a
            className="topbar-link"
            href="./codebase/index.html"
            target="_blank"
            rel="noreferrer"
            title="Repository map: file tree, import/link graph and report (opens in a new tab)"
          >
            <Network size={15} aria-hidden="true" />
            <span className="topbar-link__label">Code map</span>
          </a>
          <DataStamp />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}

/** Section tabs with a sliding indicator. Keys 1-7 switch sections (handy when presenting). */
function Tabs() {
  const state = useDataState()
  const findings = state.status === 'ready' ? state.data.findings.length : null
  const location = useLocation()
  const navigate = useNavigate()
  const nav = useRef<HTMLElement>(null)
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null)

  useLayoutEffect(() => {
    const place = () => {
      const el = nav.current?.querySelector<HTMLElement>('.is-active')
      setBar(el ? { x: el.offsetLeft, w: el.offsetWidth } : null)
    }
    place()
    document.fonts?.ready.then(place)
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [location.pathname, findings])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if ((e.target as HTMLElement).closest?.('input, select, textarea, dialog')) return
      const tab = TABS[Number(e.key) - 1]
      if (tab) navigate(tab.to)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  return (
    <nav className="tabs" aria-label="Sections" ref={nav}>
      {bar && <span className="tabs__pill" aria-hidden="true" style={{ transform: `translateX(${bar.x}px)`, width: bar.w }} />}
      {TABS.map((t, i) => (
        <NavLink key={t.to} to={t.to} title={`${t.label} (key ${i + 1})`} className={({ isActive }) => `tabs__link${isActive ? ' is-active' : ''}`}>
          <t.Icon className="tabs__icon" size={15} aria-hidden="true" />
          {t.label}
          {t.to === '/findings' && findings != null && <span className="tabs__count num">{findings}</span>}
        </NavLink>
      ))}
    </nav>
  )
}

function BrandMark() {
  return (
    <svg className="brand__mark" width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M10 3h12l6 24H4z" fill="var(--sev-medium)" />
      <path d="M4 27h24v3H4z" fill="var(--sev-critical)" />
      <text x="16" y="22" textAnchor="middle" fontSize="12" fontWeight="800" fill="oklch(0.2 0.06 282)">10</text>
    </svg>
  )
}

function DataStamp() {
  const state = useDataState()
  const [, tick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 60_000)
    return () => window.clearInterval(id)
  }, [])
  if (state.status !== 'ready') return null
  const { commit } = state.data
  const stale = daysSince(commit.date) > 7
  return (
    <a
      className={`data-stamp${stale ? ' is-stale' : ''}`}
      href={commit.url}
      target="_blank"
      rel="noreferrer"
      title={`Data built from commit ${commit.sha}${stale ? ' — no push in over a week' : ''}`}
    >
      <span className="data-stamp__label">Data</span>
      <span className="mono">{commit.short}</span>
      <span className="data-stamp__time">{relativeTime(commit.date)}</span>
    </a>
  )
}

function ThemeToggle() {
  const [theme, setThemeState] = useState<Theme>(() => (document.documentElement.dataset.theme as Theme) || 'dark')
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      className="icon-button"
      onClick={() => {
        setTheme(next, { animate: true })
        setThemeState(next)
      }}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme${next === 'light' ? ' (better on projectors)' : ''}`}
    >
      {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  )
}
