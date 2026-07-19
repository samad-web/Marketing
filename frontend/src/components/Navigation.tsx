/**
 * Navigation Components — Breadcrumbs and PageHeader
 *
 * Provides consistent navigation feedback across the application.
 */

import { useLocation, useNavigate } from 'react-router-dom';
import { ReactNode } from 'react';
import { Icon } from './Icon';
import { NAV } from '../lib/data';

/**
 * Breadcrumb component showing navigation path
 *
 * @example
 * <Breadcrumb />
 * // Shows: Workspace > Dashboard > Active Item
 */
export function Breadcrumb() {
  const location = useLocation();
  const navigate = useNavigate();

  // Parse current path
  const pathSegments = location.pathname.slice(1).split('/').filter(Boolean);
  const pageId = pathSegments[0] || 'dashboard';
  const subPage = pathSegments[1];

  // Get page label from NAV
  const pageNav = NAV.find((n) => n.id === pageId);
  const pageLabel = pageNav?.label ||
    ({ admin: 'Global admin', health: 'System health' } as Record<string, string>)[pageId] ||
    'Workspace';

  // Build breadcrumb items
  const items: Array<{ label: string; path?: string }> = [];

  // Add workspace level
  if (pageLabel) {
    items.push({ label: pageLabel, path: `/${pageId}` });
  }

  // Add sub-page if exists (e.g., edit template)
  if (subPage) {
    items.push({ label: subPage.charAt(0).toUpperCase() + subPage.slice(1) });
  }

  return (
    <div className="breadcrumb-container">
      {items.map((item, idx) => (
        <div key={idx} className="breadcrumb-item">
          {item.path && (
            <button
              onClick={() => navigate(item.path!)}
              className="breadcrumb-link"
            >
              {item.label}
            </button>
          )}
          {!item.path && (
            <span className="breadcrumb-current">{item.label}</span>
          )}
          {idx < items.length - 1 && (
            <Icon name="chevron" size={14} className="breadcrumb-sep" />
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Page header component for consistent page titles and actions
 *
 * @example
 * <PageHeader
 *   title="Templates"
 *   description="Manage your poster templates"
 *   action={{ label: 'New Template', onClick: () => {} }}
 * />
 */
interface PageHeaderProps {
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    icon?: string;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
    icon?: string;
  };
  status?: {
    label: string;
    type: 'success' | 'warning' | 'error' | 'info';
  };
  children?: ReactNode;
}

export function PageHeader({
  title,
  description,
  action,
  secondaryAction,
  status,
  children,
}: PageHeaderProps) {
  return (
    <div className="page-header">
      <div className="page-header-content">
        <div className="page-header-text">
          <h1 className="page-title">{title}</h1>
          {description && (
            <p className="page-description">{description}</p>
          )}
        </div>

        {(action || secondaryAction || status) && (
          <div className="page-header-actions">
            {status && (
              <div className={`status-badge status-${status.type}`}>
                {status.label}
              </div>
            )}
            {secondaryAction && (
              <button
                onClick={secondaryAction.onClick}
                className="btn btn-ghost btn-sm"
              >
                {secondaryAction.icon && (
                  <Icon name={secondaryAction.icon} size={14} />
                )}
                {secondaryAction.label}
              </button>
            )}
            {action && (
              <button
                onClick={action.onClick}
                className="btn btn-primary btn-sm"
              >
                {action.icon && (
                  <Icon name={action.icon} size={14} />
                )}
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>

      {children && (
        <div className="page-header-children">
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Navigation context for tracking active page
 * Prepared for future global search implementation
 */
export interface NavItemMetadata {
  id: string;
  label: string;
  icon: string;
  group: string;
  path: string;
  description?: string;
  searchTerms?: string[];
}

/**
 * Get all navigation items with metadata (for search preparation)
 */
export function getNavigationMetadata(): NavItemMetadata[] {
  return NAV.map((nav) => ({
    id: nav.id,
    label: nav.label,
    icon: nav.icon,
    group: getNavGroupForId(nav.id),
    path: `/${nav.id}`,
    searchTerms: [nav.label.toLowerCase(), nav.id.toLowerCase()],
  }));
}

/**
 * Determine navigation group for an item
 */
function getNavGroupForId(id: string): string {
  const contentItems = ['posters', 'templates', 'sheet', 'schedule', 'logs'];
  const creationItems = ['generate', 'ai', 'inspirations'];
  const adminItems = ['settings'];
  const orgItems = ['admin', 'health'];

  if (contentItems.includes(id)) return 'Content';
  if (creationItems.includes(id)) return 'Create';
  if (adminItems.includes(id)) return 'Administration';
  if (orgItems.includes(id)) return 'Organization';
  return 'Workspace';
}
