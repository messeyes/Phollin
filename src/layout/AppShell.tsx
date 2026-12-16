import { useEffect, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
  BookOpen,
  Bookmark,
  CircleUser,
  Headphones,
  Layers,
  LayoutDashboard,
  Menu,
  MessageCircle,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import { messages } from '../i18n'
import { startDictionaryInstall } from '../data/dictionary-store'
import { formatDictionarySize, useDictionaryInstall } from '../data/useDictionaryInstall'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

const workspaceItems: NavItem[] = [
  { to: '/overview', label: messages.nav.overview, icon: LayoutDashboard },
  { to: '/flashcards', label: messages.nav.flashcards, icon: Layers },
  { to: '/dictionary', label: messages.nav.dictionary, icon: BookOpen },
  { to: '/listening', label: messages.nav.listening, icon: Headphones },
  { to: '/slang', label: messages.nav.slang, icon: MessageCircle },
  { to: '/favorites', label: messages.nav.favorites, icon: Bookmark },
]

const accountItems: NavItem[] = [
  { to: '/settings', label: messages.nav.settings, icon: Settings },
  { to: '/profile', label: messages.nav.profile, icon: CircleUser },
]

function NavItems({ items, onNavigate }: { items: NavItem[]; onNavigate: () => void }) {
  return (
    <>
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
        >
          <Icon size={20} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)
  const download = useDictionaryInstall(true)
  const downloadPercent =
    download.total > 0 ? Math.min(100, Math.round((download.downloaded / download.total) * 100)) : 0
  const downloadError =
    download.error === 'quota'
      ? messages.dictionary.downloadSpaceFailed
      : download.error === 'notfound'
        ? messages.dictionary.downloadNotFound
        : download.error === 'hash'
          ? messages.dictionary.downloadHashFailed
          : download.error === 'invalid'
            ? messages.dictionary.downloadInvalid
            : download.error === 'network'
              ? messages.dictionary.downloadNetworkFailed
              : messages.dictionary.downloadFailed

  useEffect(() => {
    if (!menuOpen) return

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu()
    }

    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [menuOpen])

  return (
    <div className="app">
      <header className="topbar">
        <button
          type="button"
          className="menu-button"
          aria-label={menuOpen ? messages.nav.closeMenu : messages.nav.openMenu}
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <span className="logo">phollin.</span>
      </header>

      <aside id="sidebar" className={`sidebar${menuOpen ? ' open' : ''}`}>
        <div className="sidebar-head">
          <span className="logo">phollin.</span>
          <span className="language">{messages.nav.language}</span>
        </div>
        <div className="sidebar-rule" />
        <p className="sidebar-label">{messages.nav.workspace}</p>
        <nav className="sidebar-nav" aria-label={messages.nav.label}>
          <NavItems items={workspaceItems} onNavigate={closeMenu} />
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-rule" />
        <nav className="sidebar-nav" aria-label={messages.nav.accountLabel}>
          <NavItems items={accountItems} onNavigate={closeMenu} />
        </nav>
      </aside>

      {menuOpen ? (
        <button
          type="button"
          className="scrim"
          aria-label={messages.nav.closeMenu}
          onClick={closeMenu}
        />
      ) : null}

      <main className="main">
        {download.phase === 'checking' || download.phase === 'downloading' ? (
          <div className="dictionary-download" role="status" aria-live="polite">
            <div className="progress-track">
              <span style={{ width: `${downloadPercent}%` }} />
            </div>
            <span className="dictionary-download-text">
              {messages.dictionary.downloading}
              {download.total > 0
                ? ` · ${messages.dictionary.downloadSize(
                    formatDictionarySize(download.downloaded),
                    formatDictionarySize(download.total),
                  )}`
                : ''}
            </span>
          </div>
        ) : download.phase === 'error' ? (
          <div className="dictionary-download error" role="alert">
            <span className="dictionary-download-text">{downloadError}</span>
            <button
              type="button"
              className="secondary"
              onClick={() => void startDictionaryInstall()}
            >
              {messages.dictionary.retry}
            </button>
          </div>
        ) : null}
        <div className="content">{children}</div>
      </main>
    </div>
  )
}
