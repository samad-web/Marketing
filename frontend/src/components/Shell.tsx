/* ===== App shell: Sidebar + Topbar + Layout ===== */
import { type ReactNode, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { Breadcrumb } from './Navigation';
import { NAV } from '../lib/data';
import { useApp } from '../lib/appContext';

function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}

// Group navigation items by category
const NAV_GROUPS = [
  {
    group: 'Workspace',
    items: NAV.slice(0, 2), // Dashboard, Overview
  },
  {
    group: 'Create',
    items: NAV.slice(2, 5), // AI Studio, Inspirations, Generate
  },
  {
    group: 'Content',
    items: NAV.slice(5, 10), // Posters, Templates, Sheet, Schedule, Logs
  },
  {
    group: 'Administration',
    items: NAV.slice(10), // Settings
  },
];

function Sidebar() {
  const { user, logout } = useApp();
  const navigate = useNavigate();
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    Workspace: true,
    Create: true,
    Content: true,
    Administration: false,
  });

  const toggleGroup = (group: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [group]: !prev[group],
    }));
  };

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
        {NAV_GROUPS.map(({ group, items }) => (
          <div key={group} className="nav-group">
            <div className="nav-group-header">
              <h3 className="nav-label">{group}</h3>
            </div>
            <div className="nav-group-items">
              {items.map((n) => (
                <NavLink
                  key={n.id}
                  to={`/${n.id}`}
                  className={({ isActive }) =>
                    'nav-item' + (isActive ? ' active' : '')
                  }
                  title={n.label}
                >
                  <Icon name={n.icon} size={17} className="ni-icon" />
                  <span className="ni-label">{n.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        {/* Organization section */}
        <div className="nav-group nav-group-org">
          <div className="nav-group-header">
            <h3 className="nav-label">Organization</h3>
          </div>
          <div className="nav-group-items">
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                'nav-item' + (isActive ? ' active' : '')
              }
              title="Global Admin"
            >
              <Icon name="cog" size={17} className="ni-icon" />
              <span className="ni-label">Global Admin</span>
            </NavLink>
            <NavLink
              to="/health"
              className={({ isActive }) =>
                'nav-item' + (isActive ? ' active' : '')
              }
              title="System Health"
            >
              <Icon name="zap" size={17} className="ni-icon" />
              <span className="ni-label">System Health</span>
            </NavLink>
          </div>
        </div>
      </nav>

      <div className="sidebar-foot">
        <button
          className="user-chip"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          title="Sign out"
        >
          <div className="user-av">{user ? initials(user.name) : '—'}</div>
          <div className="user-meta">
            <b>{user?.name ?? 'Account'}</b>
            <span>{user?.role ?? ''}</span>
          </div>
          <Icon name="arrowRight" size={15} style={{ color: 'var(--ink-3)' }} />
        </button>
      </div>
    </aside>
  );
}

function Topbar() {
  const { client, theme, setTheme } = useApp();

  return (
    <header className="topbar">
      <div className="topbar-left">
        <span className="workspace-name" title={client?.name ?? 'Poster Studio'}>
          {client?.name ?? 'Poster Studio'}
        </span>
      </div>
      <div className="topbar-spacer" />
      <div className="topbar-actions">
        <button className="icon-btn" title="Help">
          <Icon name="help" size={18} />
        </button>
        <button className="icon-btn" title="Notifications" style={{ position: 'relative' }}>
          <Icon name="bell" size={18} />
          <span
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: 'var(--brand-primary)',
              border: '2px solid var(--background-surface)',
            }}
          />
        </button>
        <button
          className="icon-btn"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          title="Toggle theme"
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
        </button>
      </div>
    </header>
  );
}

function Toasts() {
  const { toasts } = useApp();

  const getToastStyle = (type?: string) => {
    const base = { background: 'var(--background-surface)', color: 'var(--text-primary)' };
    switch (type) {
      case 'success':
        return { ...base, background: 'color-mix(in oklab, var(--status-success) 10%, var(--background-surface))', icon: 'check-circle', iconColor: 'var(--status-success)' };
      case 'error':
        return { ...base, background: 'color-mix(in oklab, var(--status-error) 10%, var(--background-surface))', icon: 'alert-circle', iconColor: 'var(--status-error)' };
      case 'warning':
        return { ...base, background: 'color-mix(in oklab, var(--status-warning) 10%, var(--background-surface))', icon: 'alert-triangle', iconColor: 'var(--status-warning)' };
      case 'info':
        return { ...base, background: 'color-mix(in oklab, var(--brand-primary) 10%, var(--background-surface))', icon: 'info', iconColor: 'var(--brand-primary)' };
      default:
        return { ...base, icon: 'bell', iconColor: 'var(--text-secondary)' };
    }
  };

  return (
    <div style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 999, display: 'flex', flexDirection: 'column', gap: 12, pointerEvents: 'none' }}>
      {toasts.map((t) => {
        const style = getToastStyle(t.type);
        return (
          <div
            key={t.id}
            className="card"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '14px 16px',
              boxShadow: 'var(--shadow-md)',
              minWidth: 300,
              maxWidth: 400,
              animation: 'slideUp 300ms cubic-bezier(0.4, 0, 0.2, 1) both',
              pointerEvents: 'auto',
              background: style.background,
            }}
          >
            {/* Icon */}
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 'var(--radius-sm)',
                background: `color-mix(in oklab, ${style.iconColor} 20%, transparent)`,
                color: style.iconColor,
                display: 'grid',
                placeItems: 'center',
                flex: 'none',
              }}
            >
              <Icon name={style.icon as any} size={16} />
            </div>

            {/* Content */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                {t.msg}
              </div>
            </div>

            {/* Action */}
            {(t.action || t.undo) && (
              <div style={{ display: 'flex', gap: 6, marginLeft: 'auto', flex: 'none' }}>
                {t.action && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      t.action?.onClick();
                    }}
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--brand-primary)',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '4px 8px',
                      borderRadius: 'var(--radius-sm)',
                      transition: 'background 150ms',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'color-mix(in oklab, var(--brand-primary) 8%, transparent)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    {t.action.label}
                  </button>
                )}
                {t.undo && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      t.undo?.onClick();
                    }}
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '4px 8px',
                      borderRadius: 'var(--radius-sm)',
                      transition: 'background 150ms',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'color-mix(in oklab, var(--text-secondary) 8%, transparent)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    {t.undo.label}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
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
