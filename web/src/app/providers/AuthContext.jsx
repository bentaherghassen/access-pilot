import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  authApi,
  getStoredOrganizationId,
  getStoredTokens,
  organizationsApi,
  registerSessionExpiredHandler,
  setStoredOrganizationId,
  setStoredTokens,
  usersApi,
} from '../../services/apiClient';
import { hasRolePermission } from '../../services/constants';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [activeOrgId, setActiveOrgIdState] = useState(() => getStoredOrganizationId());
  const [bootstrapping, setBootstrapping] = useState(() =>
    Boolean(getStoredTokens()?.access_token)
  );
  const [orgLoading, setOrgLoading] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const announce = useCallback((message) => {
    setAnnouncement('');
    window.requestAnimationFrame(() => {
      setAnnouncement(message);
    });
  }, []);

  const clearSessionState = useCallback(() => {
    setStoredTokens(null);
    setStoredOrganizationId(null);
    setUser(null);
    setOrganizations([]);
    setActiveOrgIdState(null);
  }, []);

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      clearSessionState();
      announce('Your session has expired. Please sign in again.');
    });
  }, [clearSessionState, announce]);

  const setActiveOrgId = useCallback((orgId) => {
    setStoredOrganizationId(orgId);
    setActiveOrgIdState(orgId || null);
  }, []);

  const loadOrganizations = useCallback(async () => {
    setOrgLoading(true);
    try {
      const page = await organizationsApi.list({ page: 1, page_size: 100 });
      const items = page?.items || [];
      setOrganizations(items);
      const currentOrgId = getStoredOrganizationId();
      const matched = items.find((item) => item.id === currentOrgId);
      if (matched) {
        setActiveOrgId(matched.id);
      } else if (items.length > 0) {
        setActiveOrgId(items[0].id);
      } else {
        setActiveOrgId(null);
      }
      return items;
    } finally {
      setOrgLoading(false);
    }
  }, [setActiveOrgId]);

  const bootstrapSession = useCallback(async () => {
    const tokens = getStoredTokens();
    if (!tokens?.access_token) {
      setBootstrapping(false);
      return;
    }
    setBootstrapping(true);
    try {
      const me = await usersApi.getMe();
      setUser(me);
      await loadOrganizations();
    } catch {
      clearSessionState();
    } finally {
      setBootstrapping(false);
    }
  }, [clearSessionState, loadOrganizations]);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  const login = useCallback(
    async (credentials) => {
      const response = await authApi.login(credentials);
      setStoredTokens(response.tokens);
      setUser(response.user);
      await loadOrganizations();
      announce(`Signed in as ${response.user.full_name}.`);
      return response;
    },
    [loadOrganizations, announce]
  );

  const register = useCallback(
    async (payload) => {
      const response = await authApi.register(payload);
      setStoredTokens(response.tokens);
      setUser(response.user);
      await loadOrganizations();
      announce(`Account created for ${response.user.full_name}.`);
      return response;
    },
    [loadOrganizations, announce]
  );

  const logout = useCallback(
    async ({ allSessions = false } = {}) => {
      const tokens = getStoredTokens();
      try {
        await authApi.logout({
          refresh_token: allSessions ? null : tokens?.refresh_token || null,
          all_sessions: allSessions,
        });
      } catch {
        // Always clear client session state even if network call fails.
      }
      clearSessionState();
      announce(allSessions ? 'Signed out from all active sessions.' : 'Signed out.');
    },
    [clearSessionState, announce]
  );

  const refreshProfile = useCallback(async () => {
    const me = await usersApi.getMe();
    setUser(me);
    return me;
  }, []);

  const createOrganization = useCallback(
    async (payload) => {
      const org = await organizationsApi.create(payload);
      await loadOrganizations();
      setActiveOrgId(org.id);
      announce(`Workspace ${org.name} created.`);
      return org;
    },
    [loadOrganizations, setActiveOrgId, announce]
  );

  const activeOrganization = useMemo(
    () => organizations.find((org) => org.id === activeOrgId) || null,
    [organizations, activeOrgId]
  );

  const can = useCallback(
    (permission) => hasRolePermission(activeOrganization?.role, permission),
    [activeOrganization]
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      bootstrapping,
      orgLoading,
      organizations,
      activeOrganization,
      activeOrgId,
      setActiveOrgId,
      loadOrganizations,
      createOrganization,
      refreshProfile,
      login,
      register,
      logout,
      can,
      announcement,
      announce,
    }),
    [
      user,
      bootstrapping,
      orgLoading,
      organizations,
      activeOrganization,
      activeOrgId,
      setActiveOrgId,
      loadOrganizations,
      createOrganization,
      refreshProfile,
      login,
      register,
      logout,
      can,
      announcement,
      announce,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
