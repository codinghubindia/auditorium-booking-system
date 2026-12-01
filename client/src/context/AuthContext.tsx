import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types/index.js';
import { authApi, OtpChallengeResponse } from '../api/auth.api.js';

export type LoginResult =
  | { requires2FA: true; challenge: OtpChallengeResponse }
  | { requires2FA: false; user: User };

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isOffline: boolean;
  login: (credentials: { username: string; password: string }) => Promise<LoginResult>;
  verifyOtp: (challengeToken: string, otp: string) => Promise<User>;
  resendOtp: (challengeToken: string) => Promise<OtpChallengeResponse>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const refreshUser = async () => {
    // If user explicitly signed out, do not query or restore session
    const hasSession =
      localStorage.getItem('abs_logged_in') === 'true' ||
      Boolean(localStorage.getItem('abs_token'));

    if (!hasSession) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const fetchPromise = authApi.getCurrentUser();
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Auth check timeout')), 5000)
      );
      const data = await Promise.race([fetchPromise, timeoutPromise]);
      localStorage.setItem('abs_logged_in', 'true');
      setUser(data.user);
    } catch {
      localStorage.removeItem('abs_logged_in');
      localStorage.removeItem('abs_token');
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (credentials: { username: string; password: string }): Promise<LoginResult> => {
    const data = await authApi.login(credentials);
    if (data.requires2FA) {
      return { requires2FA: true, challenge: data };
    }
    setUser(data.user);
    return { requires2FA: false, user: data.user };
  };

  const verifyOtp = async (challengeToken: string, otp: string): Promise<User> => {
    const data = await authApi.verifyOtp({ challengeToken, otp });
    setUser(data.user);
    return data.user;
  };

  const resendOtp = async (challengeToken: string): Promise<OtpChallengeResponse> => {
    return authApi.resendOtp(challengeToken);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      localStorage.removeItem('abs_token');
      localStorage.removeItem('abs_logged_in');
      sessionStorage.clear();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, isOffline, login, verifyOtp, resendOtp, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

