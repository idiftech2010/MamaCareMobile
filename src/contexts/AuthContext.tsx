import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Use localhost for local development, or deployed backend for production
// For physical devices testing locally: replace 'localhost' with your machine's IP address (e.g., 192.168.x.x)
const API_BASE_URL = process.env.REACT_APP_API_URL || Constants.expoConfig?.extra?.REACT_APP_API_URL || 'http://localhost:5000/api';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin' | 'superadmin' | 'clinician' | 'data_entry';
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  register: (email: string, password: string, name: string, phone?: string) => Promise<boolean>;
  login: (email: string, password: string) => Promise<boolean>;
  loginWithGoogle: (email: string, name: string) => Promise<boolean>;
  logout: () => void;
  getToken: () => string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem('mamacare_auth').then(async (stored) => {
      if (!stored) return;
      const saved = JSON.parse(stored) as { token: string; user: User };
      const response = await fetch(`${API_BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${saved.token}` } });
      if (response.ok) {
        setToken(saved.token);
        setUser(await response.json());
      } else {
        await AsyncStorage.removeItem('mamacare_auth');
      }
    }).catch(() => AsyncStorage.removeItem('mamacare_auth'));
  }, []);

  const saveSession = useCallback((authToken: string, authUser: User) => {
    setUser(authUser);
    setToken(authToken);
    AsyncStorage.setItem('mamacare_auth', JSON.stringify({ token: authToken, user: authUser }));
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, authProvider: 'email' }),
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      saveSession(data.token, data.user);
      return true;
    } catch (error) {
      console.error('Mobile login error:', error);
      return false;
    }
  }, [saveSession]);

  const register = useCallback(async (email: string, password: string, name: string, phone?: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, name, phone, authProvider: 'email' }),
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      saveSession(data.token, data.user);
      return true;
    } catch (error) {
      console.error('Mobile register error:', error);
      return false;
    }
  }, [saveSession]);

  const loginWithGoogle = useCallback(async (email: string, name: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/google`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, name, googleId: email }),
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      saveSession(data.token, data.user);
      return true;
    } catch (error) {
      console.error('Mobile Google login error:', error);
      return false;
    }
  }, [saveSession]);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    AsyncStorage.removeItem('mamacare_auth');
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isAdmin: user?.role === 'admin' || user?.role === 'superadmin',
      register,
      login,
      loginWithGoogle,
      logout,
      getToken: () => token,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
