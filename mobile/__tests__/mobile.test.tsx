import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppProvider } from "../contexts/AppContext";
import LoginScreen from "../app/(auth)/login";
import MobileSavedScreen from "../app/(tabs)/saved";
import MobileAssistantScreen from "../app/(tabs)/assistant";
import ForgotPasswordScreen from "../app/(auth)/forgot-password";
import { Audio } from "expo-av";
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
    fireEvent.press(getByText(/^(دخول|Sign In)$/));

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

  it("records a voice question, shows the transcript, and sends it as voice input", async () => {
    const stopAndUnloadAsync = jest.fn(async () => undefined);
    (Audio.Recording.createAsync as jest.Mock).mockResolvedValue({
      recording: { stopAndUnloadAsync, getURI: () => "file:///voice.m4a" },
    });
    const transcribeSpy = jest
      .spyOn(mobileApi, "transcribe")
      .mockResolvedValue({ text: "ما نسبة الضريبة على توزيعات الأرباح؟" });
    const askSpy = jest.spyOn(mobileApi, "ask").mockRejectedValue(new Error("stop"));

    const { getByLabelText, findByDisplayValue } = render(wrap(<MobileAssistantScreen />));
    fireEvent.press(getByLabelText(/تسجيل صوتي|Record voice/));
    await waitFor(() => expect(Audio.Recording.createAsync).toHaveBeenCalled());
    fireEvent.press(getByLabelText(/إيقاف التسجيل|Stop recording/));

    expect(await findByDisplayValue("ما نسبة الضريبة على توزيعات الأرباح؟")).toBeTruthy();
    expect(stopAndUnloadAsync).toHaveBeenCalled();
    expect(transcribeSpy).toHaveBeenCalledWith(
      { uri: "file:///voice.m4a", name: "voice-question.m4a", type: "audio/m4a" },
      expect.anything()
    );

    fireEvent.press(getByLabelText(/إرسال|Send/));
    await waitFor(() =>
      expect(askSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          question: "ما نسبة الضريبة على توزيعات الأرباح؟",
          input_type: "voice",
          attachments: [{ kind: "voice", extracted_text: "ما نسبة الضريبة على توزيعات الأرباح؟" }],
        })
      )
    );
  });

  it("requests a reset and sets a new password with the token", async () => {
    jest.spyOn(mobileApi, "forgotPassword").mockResolvedValue({ message: "ok", reset_token_preview: "tok-123" });
    const resetSpy = jest.spyOn(mobileApi, "resetPassword").mockResolvedValue({ message: "done" });

    const { getByPlaceholderText, getByText, findByDisplayValue, findByText } = render(wrap(<ForgotPasswordScreen />));
    fireEvent.changeText(getByPlaceholderText("name@company.eg"), "user@taxora.eg");
    fireEvent.press(getByText(/^(إرسال|Send reset email)$/));

    expect(await findByDisplayValue("tok-123")).toBeTruthy();
    fireEvent.changeText(getByPlaceholderText("••••••••"), "NewPassword1!");
    fireEvent.press(getByText(/^(تعيين كلمة المرور|Set new password)$/));

    await waitFor(() => expect(resetSpy).toHaveBeenCalledWith({ token: "tok-123", new_password: "NewPassword1!" }));
    expect(await findByText(/تم تغيير كلمة المرور|password has been reset/)).toBeTruthy();
  });
});
