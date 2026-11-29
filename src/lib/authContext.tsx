import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getStoredToken, setStoredToken, type CatalogResponse, type WorkspaceHydration } from './api';

interface ToastItem {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

interface AppContextValue {
  token: string | null;
  loading: boolean;
  workspace: WorkspaceHydration | null;
  catalog: CatalogResponse | null;
  health: {
    storageMode: 'supabase' | 'local_sqlite';
    aiEnabled: boolean;
    provider: string;
    models: { primary: string; fast: string };
  } | null;
  toasts: ToastItem[];
  pushToast: (kind: ToastItem['kind'], message: string) => void;
  dismissToast: (id: string) => void;
  refreshWorkspace: () => Promise<void>;
  loginWithToken: (token: string) => Promise<void>;
  loginDemo: (variant: 'advance' | 'discover') => Promise<void>;
  logout: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<WorkspaceHydration | null>(null);
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [health, setHealth] = useState<AppContextValue['health']>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (kind: ToastItem['kind'], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
      setTimeout(() => dismissToast(id), 5000);
    },
    [dismissToast],
  );

  const refreshWorkspace = useCallback(async (throwOnError = false) => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setWorkspace(null);
      return;
    }
    try {
      const data = await api.me();
      setWorkspace(data);
    } catch (err) {
      setStoredToken(null);
      setToken(null);
      setWorkspace(null);
      if (throwOnError) throw err;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [cat, hlth] = await Promise.all([api.catalog(), api.health()]);
        if (active) {
          setCatalog(cat);
          setHealth(hlth);
        }
      } catch {
        // non-blocking
      }
      if (getStoredToken()) {
        await refreshWorkspace();
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshWorkspace]);

  const loginWithToken = useCallback(
    async (newToken: string) => {
      setStoredToken(newToken);
      setToken(newToken);
      await refreshWorkspace(true);
    },
    [refreshWorkspace],
  );

  const loginDemo = useCallback(
    async (variant: 'advance' | 'discover') => {
      const res = await api.demoLogin(variant);
      setStoredToken(res.token);
      setToken(res.token);
      await refreshWorkspace(true);
      pushToast(
        'info',
        variant === 'advance'
          ? 'Loaded Sample Persona: Aarav Sharma (UG Final Year — Security/GRC & Backend).'
          : 'Loaded Sample Persona: Meera Nair (Undecided Class 12 / UG Explorer).',
      );
    },
    [refreshWorkspace, pushToast],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setWorkspace(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        token,
        loading,
        workspace,
        catalog,
        health,
        toasts,
        pushToast,
        dismissToast,
        refreshWorkspace,
        loginWithToken,
        loginDemo,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
