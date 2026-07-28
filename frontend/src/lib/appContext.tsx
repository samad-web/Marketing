import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { api, getToken, setToken, clearToken, type AuthUser, type ClientDTO } from './api';

export interface Toast {
  id: number;
  msg: string;
  type?: 'success' | 'error' | 'info' | 'warning';
  action?: { label: string; onClick: () => void | Promise<void> };
  undo?: { label: string; onClick: () => void | Promise<void> };
  duration?: number;
}

interface AppState {
  ready: boolean;
  user: AuthUser | null;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;

  clients: ClientDTO[];
  client: ClientDTO | null;
  setClient: (c: ClientDTO) => void;
  refetchClients: () => Promise<void>;

  theme: 'light' | 'dark';
  setTheme: (t: 'light' | 'dark') => void;
  toast: (msg: string, opts?: Partial<Toast>) => void;
  toasts: Toast[];
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [client, setClient] = useState<ClientDTO | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('ps_theme') as 'light' | 'dark') || 'light');
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const root = document.getElementById('root');
    if (root) root.dataset.theme = theme;
    localStorage.setItem('ps_theme', theme);
  }, [theme]);

  const loadClients = useCallback(async () => {
    const list = await api.clients();
    setClients(list);

    // Extract client ID/slug from current URL path (/clients/:clientId/...)
    const pathMatch = window.location.pathname.match(/\/clients\/([^\/]+)/);
    const routeClientId = pathMatch ? pathMatch[1] : null;

    setClient((cur: ClientDTO | null) => {
      if (routeClientId) {
        // Explicit route: match client or return null (no silent list[0] fallback)
        const matched = list.find((c: ClientDTO) => c.id === routeClientId || c.slug === routeClientId);
        if (matched) {
          localStorage.setItem('ps_client', matched.id);
          return matched;
        }
        return null;
      }

      // Un-scoped route: check saved client in localStorage or current state
      const saved = localStorage.getItem('ps_client');
      const foundSaved = list.find((c: ClientDTO) => c.id === (cur?.id ?? saved));
      return foundSaved ?? null;
    });
  }, []);

  // Sync client state when browser navigation or popstate changes URL
  useEffect(() => {
    const syncClientFromUrl = () => {
      if (clients.length === 0) return;
      const pathMatch = window.location.pathname.match(/\/clients\/([^\/]+)/);
      const routeClientId = pathMatch ? pathMatch[1] : null;
      if (routeClientId) {
        const matched = clients.find((c: ClientDTO) => c.id === routeClientId || c.slug === routeClientId);
        setClient(matched ?? null);
      }
    };
    window.addEventListener('popstate', syncClientFromUrl);
    return () => window.removeEventListener('popstate', syncClientFromUrl);
  }, [clients]);

  // restore session on boot
  useEffect(() => {
    (async () => {
      if (!getToken()) { setReady(true); return; }
      try {
        const me = await api.me();
        setUser(me);
        await loadClients();
      } catch {
        clearToken();
      } finally {
        setReady(true);
      }
    })();
  }, [loadClients]);

  const login = useCallback((token: string, u: AuthUser) => {
    setToken(token);
    setUser(u);
    loadClients().catch(() => {});
  }, [loadClients]);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    setClients([]);
    setClient(null);
  }, []);

  const selectClient = useCallback((c: ClientDTO) => {
    localStorage.setItem('ps_client', c.id);
    setClient(c);
  }, []);

  const toast = useCallback((msg: string, opts?: Partial<Toast>) => {
    const id = Date.now() + Math.random();
    const duration = opts?.duration ?? 4000;
    setToasts((s) => [...s, { id, msg, ...opts }]);
    setTimeout(() => setToasts((s) => s.filter((x) => x.id !== id)), duration);
  }, []);

  return (
    <Ctx.Provider value={{ ready, user, login, logout, clients, client, setClient: selectClient, refetchClients: loadClients, theme, setTheme, toast, toasts }}>
      {children}
    </Ctx.Provider>
  );
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
