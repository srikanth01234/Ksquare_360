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
    function expired() { setUser(null); }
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
    setUser(response.data);
  }

  async function logout() {
    try { await authApi.logout(); }
    catch (error) { if (error.status !== 401) throw error; }
    setUser(null);
  }

  async function changePassword(passwords) {
    await authApi.changePassword(passwords);
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, checking, connectionError, refresh, login, logout, changePassword, can }}>
    {children}
  </AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext) || { user: null, can: noAccess };
}
