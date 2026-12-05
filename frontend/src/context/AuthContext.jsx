import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);
const noAccess = () => false;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [connectionError, setConnectionError] = useState('');

  const refresh = useCallback(async (showLoading = true) => {
    if (showLoading) setChecking(true);
    try {
      setUser((await authApi.me()).data);
      setConnectionError('');
    } catch (error) {
      if (error.status === 401) {
        setConnectionError('');
        setUser(null);
      } else if (showLoading) {
        setConnectionError('Could not check your session. Try again.');
        setUser(null);
      }
    } finally {
      if (showLoading) setChecking(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    function expired() {
      localStorage.removeItem('ksquare_token');
      setUser(null);
    }
    function checkCurrentAccess() { refresh(false); }
    window.addEventListener('ksquare:session-ended', expired);
    window.addEventListener('focus', checkCurrentAccess);
    return () => {
      window.removeEventListener('ksquare:session-ended', expired);
      window.removeEventListener('focus', checkCurrentAccess);
    };
  }, [refresh]);

  function can(permission) {
    return Boolean(user && (user.role.key === 'admin' || user.role.permissions.includes(permission)));
  }

  async function login(credentials) {
    const response = await authApi.login(credentials);
    if (response?.token) {
      localStorage.setItem('ksquare_token', response.token);
    }
    setUser(response.data);
  }

  async function logout() {
    try { await authApi.logout(); }
    catch (error) { if (error.status !== 401) throw error; }
    localStorage.removeItem('ksquare_token');
    setUser(null);
  }

  async function changePassword(passwords) {
    const response = await authApi.changePassword(passwords);
    if (response?.token) {
      localStorage.setItem('ksquare_token', response.token);
    }
    setUser(response?.data || null);
  }

  return <AuthContext.Provider value={{ user, checking, connectionError, refresh, login, logout, changePassword, can }}>
    {children}
  </AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext) || { user: null, can: noAccess };
}
