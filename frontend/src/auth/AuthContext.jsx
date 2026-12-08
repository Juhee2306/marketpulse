import { useEffect, useState } from 'react';
import { AUTH_EXPIRED_EVENT } from '../api/client.js';
import { AuthContext } from './authContext.js';
import {
  clearSession,
  getAccessToken,
  getCurrentUser,
  signIn,
} from './authService.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authMessage, setAuthMessage] = useState('');

  useEffect(() => {
    let active = true;

    const handleExpiredSession = () => {
      if (active) {
        setUser(null);
        setAuthMessage('Your session expired. Sign in to continue.');
      }
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpiredSession);

    async function restoreSession() {
      if (!getAccessToken()) {
        setLoading(false);
        return;
      }

      try {
        const currentUser = await getCurrentUser();
        if (active) {
          setUser(currentUser);
        }
      } catch (error) {
        if (active && error.response?.status !== 401) {
          setAuthMessage('We could not verify your session. Check the API connection and try again.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpiredSession);
    };
  }, []);

  async function login(credentials) {
    setAuthMessage('');
    const authenticatedUser = await signIn(credentials);
    setUser(authenticatedUser);
    return authenticatedUser;
  }

  function logout() {
    clearSession();
    setUser(null);
    setAuthMessage('');
  }

  const value = {
    user,
    loading,
    authMessage,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
