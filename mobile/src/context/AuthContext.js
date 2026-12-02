import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  authApi,
  googleDriveApi,
  setUnauthorizedHandler,
  TOKEN_STORAGE_KEY,
} from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [shouldPromptDriveBackup, setShouldPromptDriveBackup] = useState(false);

  const clearSession = useCallback(async () => {
    await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setShouldPromptDriveBackup(false);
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
      if (!createdUser?.googleDrive?.connected) {
        setShouldPromptDriveBackup(true);
      }
      return createdUser;
    },
    [persistSession]
  );

  const googleSignIn = useCallback(
    async ({ idToken, accessToken }) => {
      const res = await authApi.googleAuth({ idToken, accessToken });
      const { token: newToken, user: signedInUser, isNewUser } = res.data;
      await persistSession(newToken, signedInUser);
      if (isNewUser && !signedInUser?.googleDrive?.connected) {
        setShouldPromptDriveBackup(true);
      }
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

  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      await authApi.changePassword({ currentPassword, newPassword });
      await refreshProfile();
    },
    [refreshProfile]
  );

  const connectGoogleDrive = useCallback(async (payload) => {
    const res = await googleDriveApi.connect(payload);
    if (res.data?.user) {
      setUser(res.data.user);
    }
    setShouldPromptDriveBackup(false);
    return res.data;
  }, []);

  const backupToGoogleDrive = useCallback(async (payload = {}) => {
    const res = await googleDriveApi.backup(payload);
    if (res.data?.drive) {
      setUser((prev) => (prev ? { ...prev, googleDrive: res.data.drive } : prev));
    }
    return res.data;
  }, []);

  const disconnectGoogleDrive = useCallback(async () => {
    const res = await googleDriveApi.disconnect();
    if (res.data?.user) {
      setUser(res.data.user);
    }
    return res.data;
  }, []);

  const dismissDriveBackupPrompt = useCallback(async () => {
    setShouldPromptDriveBackup(false);
    try {
      const res = await googleDriveApi.dismissPrompt();
      if (res.data?.user) {
        setUser(res.data.user);
      }
    } catch {
      // Ignore dismiss network error; modal is already closed locally
    }
  }, []);

  const logout = useCallback(async () => {
    await clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      initializing,
      isAuthenticated: Boolean(token && user),
      shouldPromptDriveBackup,
      login,
      register,
      googleSignIn,
      refreshProfile,
      updateProfile,
      changePassword,
      connectGoogleDrive,
      backupToGoogleDrive,
      disconnectGoogleDrive,
      dismissDriveBackupPrompt,
      logout,
    }),
    [
      user,
      token,
      initializing,
      shouldPromptDriveBackup,
      login,
      register,
      googleSignIn,
      refreshProfile,
      updateProfile,
      changePassword,
      connectGoogleDrive,
      backupToGoogleDrive,
      disconnectGoogleDrive,
      dismissDriveBackupPrompt,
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
