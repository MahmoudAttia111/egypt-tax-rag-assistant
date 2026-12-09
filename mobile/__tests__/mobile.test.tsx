import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppProvider } from "../contexts/AppContext";
import LoginScreen from "../app/(auth)/login";
import MobileSavedScreen from "../app/(tabs)/saved";
import { mobileApi } from "../services/api";
import { offlineCache } from "../services/storage";

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => ({}),
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  selectionAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
  NotificationFeedbackType: { Success: "success", Error: "error" },
}));

function wrap(node: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <AppProvider>{node}</AppProvider>
    </QueryClientProvider>
  );
}

describe("Taxora Mobile App", () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    await AsyncStorage.clear();
  });

  it("authenticates user from LoginScreen", async () => {
    const loginSpy = jest.spyOn(mobileApi, "login").mockResolvedValue({
      access_token: "acc-1",
      refresh_token: "ref-1",
      token_type: "bearer",
      expires_in: 1800,
      user: {
        id: "u1",
        email: "user@taxora.eg",
        full_name: "Karim",
        role: "user",
        is_active: true,
        language: "en",
        theme: "light",
        notifications_enabled: true,
        email_updates_enabled: true,
        created_at: new Date().toISOString(),
      },
    });

    const { getByPlaceholderText, getByText } = render(wrap(<LoginScreen />));
    fireEvent.changeText(getByPlaceholderText("name@company.eg"), "user@taxora.eg");
    fireEvent.changeText(getByPlaceholderText("••••••••"), "Password123!");
    fireEvent.press(getByText(/دخول|Sign In/i));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        email: "user@taxora.eg",
        password: "Password123!",
      });
    });
  });

  it("displays offline cached saved articles with explicit offline notice when API fails", async () => {
    await offlineCache.saveBookmarks([
      {
        id: "b1",
        article_id: "law-6-2025-art-10",
        law_id: "law-6-2025",
        law_number: "6/2025",
        article_label: "مادة 10",
        folder: "General",
        article_text: "تحدد الضريبة على الدخل المستحقة",
        article_status: "active",
        created_at: new Date().toISOString(),
      },
    ]);

    jest.spyOn(mobileApi, "listBookmarks").mockRejectedValue(new Error("Offline"));
    jest.spyOn(mobileApi, "listSavedAnswers").mockRejectedValue(new Error("Offline"));

    const { findByText } = render(wrap(<MobileSavedScreen />));
    expect(await findByText(/6\/2025 — مادة 10/)).toBeTruthy();
    expect(await findByText(/وضع عدم الاتصال|Offline Mode/)).toBeTruthy();
  });
});
