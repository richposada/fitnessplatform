'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  username: string;
}

interface AuthContext {
  user: AuthUser | null;
  accessToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthCtx = createContext<AuthContext | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('auth_user');
    const token = localStorage.getItem('access_token');
    if (stored && token) {
      setUser(JSON.parse(stored) as AuthUser);
      setAccessToken(token);
    }
    setIsLoading(false);
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<void> => {
    const res = await fetch('/api/proxy/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      throw new Error('Login failed');
    }

    const data = (await res.json()) as { accessToken: string; user: AuthUser };
    setUser(data.user);
    setAccessToken(data.accessToken);
    localStorage.setItem('auth_user', JSON.stringify(data.user));
    localStorage.setItem('access_token', data.accessToken);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    if (accessToken) {
      await fetch('/api/proxy/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => null);
    }
    setUser(null);
    setAccessToken(null);
    localStorage.removeItem('auth_user');
    localStorage.removeItem('access_token');
  }, [accessToken]);

  return (
    <AuthCtx.Provider value={{ user, accessToken, login, logout, isLoading }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth(): AuthContext {
  const ctx = useContext(AuthCtx);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
