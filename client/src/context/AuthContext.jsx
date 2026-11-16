// Keeps the logged-in user in one place so every page can read it.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, ApiError } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Asks the server who is logged in (the session cookie is sent automatically).
  const refresh = useCallback(async () => {
    try {
      const profile = await api.get('/users/me');
      setUser(profile);
      return profile;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        return null;
      }
      throw err;
    }
  }, []);

  useEffect(() => {
    refresh()
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [refresh]);

  const login = async (universityEmail, password) => {
    await api.post('/auth/login', { universityEmail, password });
    return refresh();
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
