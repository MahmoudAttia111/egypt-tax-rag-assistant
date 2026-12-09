import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { BookmarkItem, SavedAnswerItem } from "@/types/api";

const ACCESS_KEY = "taxora_access_token";
const REFRESH_KEY = "taxora_refresh_token";
const ONBOARDED_KEY = "taxora_onboarded";
const OFFLINE_BOOKMARKS_KEY = "taxora_offline_bookmarks_v1";
const OFFLINE_ANSWERS_KEY = "taxora_offline_answers_v1";
const PREFS_KEY = "taxora_local_prefs";

async function setSecure(key: string, val: string) {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(key, val);
  } else {
    await SecureStore.setItemAsync(key, val);
  }
}

async function getSecure(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteSecure(key: string) {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(key);
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}

export const secureTokens = {
  getAccess: () => getSecure(ACCESS_KEY),
  getRefresh: () => getSecure(REFRESH_KEY),
  setTokens: async (access: string, refresh: string) => {
    await Promise.all([setSecure(ACCESS_KEY, access), setSecure(REFRESH_KEY, refresh)]);
  },
  clear: async () => {
    await Promise.all([deleteSecure(ACCESS_KEY), deleteSecure(REFRESH_KEY)]);
  },
};

export const offlineCache = {
  saveBookmarks: async (items: BookmarkItem[]) => {
    await AsyncStorage.setItem(
      OFFLINE_BOOKMARKS_KEY,
      JSON.stringify({ cachedAt: new Date().toISOString(), items })
    );
  },
  loadBookmarks: async (): Promise<{ cachedAt: string | null; items: BookmarkItem[] }> => {
    const raw = await AsyncStorage.getItem(OFFLINE_BOOKMARKS_KEY);
    if (!raw) return { cachedAt: null, items: [] };
    try {
      return JSON.parse(raw);
    } catch {
      return { cachedAt: null, items: [] };
    }
  },
  saveAnswers: async (items: SavedAnswerItem[]) => {
    await AsyncStorage.setItem(
      OFFLINE_ANSWERS_KEY,
      JSON.stringify({ cachedAt: new Date().toISOString(), items })
    );
  },
  loadAnswers: async (): Promise<{ cachedAt: string | null; items: SavedAnswerItem[] }> => {
    const raw = await AsyncStorage.getItem(OFFLINE_ANSWERS_KEY);
    if (!raw) return { cachedAt: null, items: [] };
    try {
      return JSON.parse(raw);
    } catch {
      return { cachedAt: null, items: [] };
    }
  },
  setOnboarded: async () => AsyncStorage.setItem(ONBOARDED_KEY, "1"),
  isOnboarded: async () => (await AsyncStorage.getItem(ONBOARDED_KEY)) === "1",
  savePrefs: async (prefs: { language: string; theme: string }) =>
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs)),
  loadPrefs: async (): Promise<{ language?: string; theme?: string }> => {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  },
};
