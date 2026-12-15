import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AppConfig,
  AuthSession,
  ChoUnit,
  DashboardTab,
  DataMode,
  UnitAccess,
  UserRole,
} from '../types/dashboard';
import { loginLiveApi, logoutLiveApi } from '../services/api';
import {
  cleanupLegacyStorage,
  loadSession,
  saveSession,
  SESSION_STORAGE_KEY,
  SESSION_TIMEOUT_MS,
} from '../services/storage';
import { canRoleAccessMenu, normalizeAllowedMenus } from '../utils/menuAccess';
import { getAllowedUnits, normalizeUnitAccess } from '../utils/units';
import { useToast } from './ToastContext';

interface AuthContextValue {
  session: AuthSession | null;
  canInput: boolean;
  canEdit: boolean;
  canDelete: boolean;
  isAdmin: boolean;
  unitAccess: UnitAccess;
  canSwitchUnit: boolean;
  allowedMenus: string[] | null;
  canAccessMenu: (tab: DashboardTab) => boolean;
  updateSessionAllowedMenus: (nextAllowedMenus: string[] | null) => void;
  loginDemo: (role: UserRole, customUsername?: string, remember?: boolean) => void;
  loginLive: (
    config: AppConfig,
    username: string,
    password: string,
    remember?: boolean,
    requestedUnit?: ChoUnit
  ) => Promise<void>;
  loginLegacyCsv: (
    role: UserRole,
    customUsername?: string,
    remember?: boolean
  ) => void;
  logout: (config?: AppConfig) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_NAMES: Record<UserRole, string> = {
  view: 'Viewer Demo',
  input: 'Inputer Demo',
  admin: 'Administrator Demo',
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [session, setSession] = useState<AuthSession | null>(() => {
    cleanupLegacyStorage();
    return loadSession();
  });

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SESSION_STORAGE_KEY) {
        setSession(loadSession());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!session) return;
    const remaining = session.expiresAt - Date.now();
    if (remaining <= 0) {
      saveSession(null);
      setSession(null);
      return;
    }
    const timer = window.setTimeout(() => {
      saveSession(null);
      setSession(null);
      showToast('Sesi login 4 jam telah berakhir. Silakan masuk kembali.', 'info');
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [session, showToast]);

  const createLocalSession = useCallback(
    (role: UserRole, mode: DataMode, username?: string, remember = true) => {
      const now = Date.now();
      const next: AuthSession = {
        username: username || DEMO_NAMES[role],
        role,
        unitAccess: 'both',
        allowedMenus: null,
        token: mode === 'demo' ? `demo-${role}-${now}` : 'legacy-csv-session',
        mode,
        loginAt: now,
        expiresAt: now + SESSION_TIMEOUT_MS,
      };
      saveSession(next, remember);
      setSession(next);
    },
    []
  );

  const loginDemo = useCallback(
    (role: UserRole, customUsername?: string, remember = true) => {
      const display = customUsername?.trim() || DEMO_NAMES[role];
      createLocalSession(role, 'demo', display, remember);
      showToast(`Masuk sebagai ${display}`, 'success');
    },
    [createLocalSession, showToast]
  );

  const loginLegacyCsv = useCallback(
    (role: UserRole, customUsername?: string, remember = true) => {
      const display = customUsername?.trim() || `CHO ${role.toUpperCase()}`;
      createLocalSession(role, 'live-csv', display, remember);
      showToast(`Masuk sebagai ${display} (Live Sheet)`, 'success');
    },
    [createLocalSession, showToast]
  );

  const loginLive = useCallback(
    async (
      config: AppConfig,
      username: string,
      password: string,
      remember = true,
      requestedUnit: ChoUnit = 'fixed'
    ) => {
      const res = await loginLiveApi(config, username, password, requestedUnit);
      if (!res.ok || !res.token || !res.user) {
        throw new Error(res.error || 'Login gagal. Periksa kredensial Anda.');
      }
      const now = Date.now();
      const next: AuthSession = {
        username: res.user.username,
        role: res.user.role,
        unitAccess: normalizeUnitAccess(res.user.unitAccess),
        allowedMenus:
          res.user.role === 'admin'
            ? null
            : normalizeAllowedMenus(res.user.allowedMenus),
        token: res.token,
        mode: 'live-gas',
        loginAt: res.loginAt || now,
        expiresAt: res.expiresAt || now + SESSION_TIMEOUT_MS,
      };
      saveSession(next, remember);
      setSession(next);
      showToast(`Selamat datang, ${next.username} (${next.role.toUpperCase()})`, 'success');
    },
    [showToast]
  );

  const logout = useCallback(
    async (config?: AppConfig) => {
      const tokenToRevoke =
        session?.mode === 'live-gas' ? session.token : '';
      saveSession(null);
      setSession(null);
      showToast('Anda telah keluar dari dashboard.', 'info');
      if (tokenToRevoke && config?.webhookUrl) {
        void logoutLiveApi(config, tokenToRevoke);
      }
    },
    [session, showToast]
  );

  const canInput = session?.role === 'input' || session?.role === 'admin';
  const canEdit = session?.role === 'admin';
  const canDelete = session?.role === 'admin';
  const isAdmin = session?.role === 'admin';
  const unitAccess = normalizeUnitAccess(session?.unitAccess);
  const canSwitchUnit = session ? getAllowedUnits(unitAccess).length > 1 : true;
  const allowedMenus =
    !session || session.role === 'admin'
      ? null
      : normalizeAllowedMenus(session.allowedMenus);

  const canAccessMenu = useCallback(
    (tab: DashboardTab) =>
      canRoleAccessMenu(session?.role, session?.allowedMenus, tab),
    [session?.role, session?.allowedMenus]
  );

  const updateSessionAllowedMenus = useCallback(
    (nextAllowedMenus: string[] | null) => {
      setSession((prev) => {
        if (!prev || prev.role === 'admin') return prev;
        const normalizedNext = normalizeAllowedMenus(nextAllowedMenus);
        const normalizedPrev = normalizeAllowedMenus(prev.allowedMenus);
        if (JSON.stringify(normalizedPrev) === JSON.stringify(normalizedNext)) {
          return prev;
        }
        const updated: AuthSession = {
          ...prev,
          allowedMenus: normalizedNext,
        };
        const remembered = Boolean(localStorage.getItem(SESSION_STORAGE_KEY));
        saveSession(updated, remembered);
        return updated;
      });
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        canInput,
        canEdit,
        canDelete,
        isAdmin,
        unitAccess,
        canSwitchUnit,
        allowedMenus,
        canAccessMenu,
        updateSessionAllowedMenus,
        loginDemo,
        loginLive,
        loginLegacyCsv,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
