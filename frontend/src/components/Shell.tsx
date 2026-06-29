/* ===== App shell: Sidebar + Topbar + Layout ===== */
import { type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { NAV } from '../lib/data';
import { useApp } from '../lib/appContext';

function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}

function Sidebar() {
  const { user, logout } = useApp();
  const navigate = useNavigate();
  return (
    <aside className="sidebar">
      <div className="brand-row">
        <div className="brand-mark">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 4h14v16H5z" /><path d="M5 9h14" /><path d="M9 4v5" />
          </svg>
        </div>
        <div className="brand-name">Poster Studio<small>scheduler</small></div>
      </div>

      <nav className="nav">
        <div className="nav-label">Workspace</div>
        {NAV.map((n) => (
          <NavLink key={n.id} to={`/${n.id}`} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
            <Icon name={n.icon} size={17} className="ni-icon" />
            {n.label}
          </NavLink>
        ))}
        <div className="nav-label">Org</div>
        <NavLink to="/admin" className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
          <Icon name="cog" size={17} className="ni-icon" />Global admin
        </NavLink>
        <NavLink to="/health" className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
          <Icon name="zap" size={17} className="ni-icon" />System health
        </NavLink>
      </nav>

      <div className="sidebar-foot">
        <button className="user-chip" onClick={() => { logout(); navigate('/login'); }} title="Sign out">
          <div className="user-av">{user ? initials(user.name) : '—'}</div>
          <div className="user-meta"><b>{user?.name ?? 'Account'}</b><span>{user?.role ?? ''}</span></div>
          <Icon name="arrowRight" size={15} style={{ color: 'var(--ink-3)' }} />
        </button>
      </div>
    </aside>
  );
}

function Topbar() {
  const { client, theme, setTheme } = useApp();
  const loc = useLocation();
  const id = loc.pathname.slice(1) || 'generate';
  const label = NAV.find((n) => n.id === id)?.label ?? ({ admin: 'Global admin', health: 'System health' } as Record<string, string>)[id] ?? 'Workspace';
  return (
    <header className="topbar">
      <div className="crumbs">
        <span>{client?.name ?? 'Poster Studio'}</span>
        <Icon name="chevron" size={13} className="sep" />
        <b>{label}</b>
      </div>
      <div className="topbar-spacer" />
      <button className="icon-btn" title="Help"><Icon name="help" size={18} /></button>
      <button className="icon-btn" title="Notifications" style={{ position: 'relative' }}>
        <Icon name="bell" size={18} />
        <span style={{ position: 'absolute', top: 8, right: 8, width: 7, height: 7, borderRadius: '50%', background: 'var(--brand)', border: '2px solid var(--surface)' }} />
      </button>
      <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Toggle theme">
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
      </button>
    </header>
  );
}

function Toasts() {
  const { toasts } = useApp();
  return (
    <div style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 999, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {toasts.map((t) => (
        <div key={t.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '12px 15px', boxShadow: 'var(--shadow-3)', minWidth: 280, maxWidth: 380, animation: 'riseIn .3s ease both' }}>
          <span style={{ width: 30, height: 30, borderRadius: 9, background: 'color-mix(in oklab, var(--pop) 30%, transparent)', color: 'var(--pop-ink)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="bell" size={16} /></span>
          <span style={{ fontSize: 13, color: 'var(--ink)', lineHeight: 1.35 }}>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

export function Layout() {
  return (
    <div className="app">
      <Sidebar />
      <div className="main">
        <Topbar />
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Outlet />
        </div>
      </div>
      <Toasts />
    </div>
  );
}
