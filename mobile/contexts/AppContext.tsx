import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import { mobileApi } from "@/services/api";
import { offlineCache, secureTokens } from "@/services/storage";
import { palette } from "@/constants/theme";
import type { AuthTokenResponse, Language, ThemeMode, User } from "@/types/api";

interface AppContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  onboarded: boolean;
  language: Language;
  isRtl: boolean;
  theme: ThemeMode;
  isDark: boolean;
  colors: typeof palette.light | typeof palette.dark;
  setLanguage: (lang: Language) => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    profession?: string;
    language: Language;
  }) => Promise<User>;
  logout: () => Promise<void>;
  setUserDirect: (user: User) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [onboarded, setOnboarded] = useState(false);
  const [language, setLangState] = useState<Language>("ar");
  const [theme, setThemeState] = useState<ThemeMode>("light");

  const bootstrap = useCallback(async () => {
    try {
      const [hasOnboarded, prefs, access] = await Promise.all([
        offlineCache.isOnboarded(),
        offlineCache.loadPrefs(),
        secureTokens.getAccess(),
      ]);
      setOnboarded(hasOnboarded);
      if (prefs.language === "en" || prefs.language === "ar") setLangState(prefs.language);
      if (prefs.theme === "light" || prefs.theme === "dark" || prefs.theme === "system") {
        setThemeState(prefs.theme);
      }

      if (access) {
        try {
          const me = await mobileApi.me();
          setUser(me);
        } catch {
          await secureTokens.clear();
          setUser(null);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const setLanguage = async (next: Language) => {
    setLangState(next);
    await offlineCache.savePrefs({ language: next, theme });
  };

  const setTheme = async (next: ThemeMode) => {
    setThemeState(next);
    await offlineCache.savePrefs({ language, theme: next });
  };

  const completeOnboarding = async () => {
    setOnboarded(true);
    await offlineCache.setOnboarded();
  };

  const handleAuth = async (res: AuthTokenResponse) => {
    await secureTokens.setTokens(res.access_token, res.refresh_token);
    setUser(res.user);
    return res.user;
  };

  const login = async (email: string, password: string) => {
    const res = await mobileApi.login({ email, password });
    return handleAuth(res);
  };

  const register = async (payload: {
    email: string;
    password: string;
    full_name: string;
    profession?: string;
    language: Language;
  }) => {
    const res = await mobileApi.register(payload);
    return handleAuth(res);
  };

  const logout = async () => {
    await secureTokens.clear();
    setUser(null);
  };

  const isDark = theme === "system" ? systemScheme === "dark" : theme === "dark";
  const colors = isDark ? palette.dark : palette.light;

  return (
    <AppContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        onboarded,
        language,
        isRtl: language === "ar",
        theme,
        isDark,
        colors,
        setLanguage,
        setTheme,
        completeOnboarding,
        login,
        register,
        logout,
        setUserDirect: setUser,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
