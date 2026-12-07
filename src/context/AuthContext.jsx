import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from '../services/api';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

function decodeJwtPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

function getInitialAuthState() {
  try {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    const rawUser = localStorage.getItem(AUTH_USER_KEY);
    if (!token || !rawUser) return { token: null, user: null };

    const payload = decodeJwtPayload(token);
    if (payload && payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      return { token: null, user: null };
    }

    return { token, user: JSON.parse(rawUser) };
  } catch {
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(getInitialAuthState);

  const persistSession = useCallback((token, user) => {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    setAuth({ token, user });
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    setAuth({ token: null, user: null });
  }, []);

  useEffect(() => {
    const onExpired = () => logout();
    window.addEventListener('gs-auth-expired', onExpired);
    return () => window.removeEventListener('gs-auth-expired', onExpired);
  }, [logout]);

  const login = useCallback(
    async ({ email, password }) => {
      const result = await authService.login({ email, password });
      persistSession(result.token, result.user);
      return result.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ full_name, email, phone_number, password, consent_accepted = true }) => {
      await authService.register({ full_name, email, phone_number, password, consent_accepted });
      const loginRes = await authService.login({ email, password });
      persistSession(loginRes.token, loginRes.user);
      return loginRes.user;
    },
    [persistSession]
  );

  const updateUserLocal = useCallback((nextUser) => {
    setAuth((prev) => {
      const merged = { ...(prev.user || {}), ...nextUser };
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(merged));
      return { ...prev, user: merged };
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: auth.user,
        token: auth.token,
        isAuthenticated: Boolean(auth.token && auth.user),
        login,
        register,
        logout,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
