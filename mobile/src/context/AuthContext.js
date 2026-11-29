import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi, setUnauthorizedHandler, TOKEN_STORAGE_KEY } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const clearSession = useCallback(async () => {
    await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback(async (newToken, newUser) => {
    await AsyncStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    const hydrate = async () => {
      try {
        const storedToken = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
        if (!storedToken) {
          return;
        }
        setToken(storedToken);
        const res = await authApi.getMe();
        if (active) {
          setUser(res.data?.user || null);
        }
      } catch {
        if (active) {
          await clearSession();
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    };

    hydrate();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(
    async ({ identifier, password }) => {
      const res = await authApi.login({ identifier, password });
      const { token: newToken, user: loggedInUser } = res.data;
      await persistSession(newToken, loggedInUser);
      return loggedInUser;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload) => {
      const res = await authApi.register(payload);
      const { token: newToken, user: createdUser } = res.data;
      await persistSession(newToken, createdUser);
      return createdUser;
    },
    [persistSession]
  );

  const googleSignIn = useCallback(
    async ({ idToken, accessToken }) => {
      const res = await authApi.googleAuth({ idToken, accessToken });
      const { token: newToken, user: signedInUser, isNewUser } = res.data;
      await persistSession(newToken, signedInUser);
      return { user: signedInUser, isNewUser };
    },
    [persistSession]
  );

  const refreshProfile = useCallback(async () => {
    const res = await authApi.getMe();
    const fetchedUser = res.data?.user || null;
    setUser(fetchedUser);
    return fetchedUser;
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const res = await authApi.updateMe(payload);
    const updatedUser = res.data?.user || null;
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    await authApi.changePassword({ currentPassword, newPassword });
    await refreshProfile();
  }, [refreshProfile]);

  const logout = useCallback(async () => {
    await clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      initializing,
      isAuthenticated: Boolean(token && user),
      login,
      register,
      googleSignIn,
      refreshProfile,
      updateProfile,
      changePassword,
      logout,
    }),
    [
      user,
      token,
      initializing,
      login,
      register,
      googleSignIn,
      refreshProfile,
      updateProfile,
      changePassword,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
};
