import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi } from "@/services/api";
import { tokenStorage } from "@/services/apiClient";
import type { AuthTokenResponse, Language, User } from "@/types/api";
import { useLanguage } from "./LanguageContext";
import { useTheme } from "./ThemeContext";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    profession?: string;
    language: Language;
  }) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUserDirect: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { setLanguage } = useLanguage();
  const { setTheme } = useTheme();

  const applyUserPreferences = useCallback(
    (u: User) => {
      if (u.language === "ar" || u.language === "en") setLanguage(u.language);
      if (u.theme === "light" || u.theme === "dark" || u.theme === "system") setTheme(u.theme);
    },
    [setLanguage, setTheme]
  );

  const handleAuthSuccess = useCallback(
    (data: AuthTokenResponse) => {
      tokenStorage.setTokens(data.access_token, data.refresh_token);
      setUser(data.user);
      applyUserPreferences(data.user);
      return data.user;
    },
    [applyUserPreferences]
  );

  const refreshUser = useCallback(async () => {
    const token = tokenStorage.getAccess();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const me = await authApi.me();
      setUser(me);
    } catch {
      tokenStorage.clear();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const data = await authApi.login({ email, password });
    return handleAuthSuccess(data);
  };

  const register = async (payload: {
    email: string;
    password: string;
    full_name: string;
    profession?: string;
    language: Language;
  }) => {
    const data = await authApi.register(payload);
    return handleAuthSuccess(data);
  };

  const logout = () => {
    tokenStorage.clear();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
        setUserDirect: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
