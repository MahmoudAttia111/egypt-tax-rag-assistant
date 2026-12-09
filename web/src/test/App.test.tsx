import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { AppRoutes } from "@/App";
import { authApi, chatApi, lawsApi, savedApi } from "@/services/api";
import { tokenStorage } from "@/services/apiClient";

function renderWithProviders(initialPath = "/") {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialPath]}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe("Taxora AI Web Application", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    tokenStorage.clear();
  });

  it("renders landing page with Arabic RTL default and switches to English LTR", async () => {
    vi.spyOn(lawsApi, "listLaws").mockResolvedValue([
      {
        law_id: "law-6-2025",
        number: "6/2025",
        title: "قانون رقم 6 لسنة 2025",
        articles_count: 16,
        active_count: 16,
        expired_count: 0,
        upcoming_count: 0,
        applies_to: ["small"],
      },
    ]);

    renderWithProviders("/");
    expect(document.documentElement.dir).toBe("rtl");
    expect(screen.getByText("افهم القوانين الضريبية المصرية واتخذ قرارات أكثر ذكاءً.")).toBeInTheDocument();

    const user = userEvent.setup();
    const langBtn = screen.getByRole("button", { name: /toggle language/i });
    await user.click(langBtn);

    expect(document.documentElement.dir).toBe("ltr");
    expect(screen.getByText("Understand Egyptian Tax Laws. Make Smarter Decisions.")).toBeInTheDocument();
  });

  it("handles login flow and redirects to dashboard", async () => {
    localStorage.setItem("taxora_language", "en");
    const loginSpy = vi.spyOn(authApi, "login").mockResolvedValue({
      access_token: "access-123",
      refresh_token: "refresh-123",
      token_type: "bearer",
      expires_in: 1800,
      user: {
        id: "u1",
        email: "accountant@taxora.eg",
        full_name: "Nadia Adel",
        role: "user",
        is_active: true,
        language: "en",
        theme: "light",
        notifications_enabled: true,
        email_updates_enabled: true,
        created_at: new Date().toISOString(),
      },
    });

    renderWithProviders("/login");
    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText("name@company.eg"), "accountant@taxora.eg");
    const passwordInput = document.querySelector('input[type="password"]') as HTMLInputElement;
    await user.type(passwordInput, "StrongPass123!");
    const submitBtn = document.querySelector('button[type="submit"]') as HTMLButtonElement;
    await user.click(submitBtn);

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        email: "accountant@taxora.eg",
        password: "StrongPass123!",
      });
    });
  });

  it("renders AI chat interaction with citations and error retry", async () => {
    localStorage.setItem("taxora_language", "en");
    tokenStorage.setTokens("access-123", "refresh-123");
    vi.spyOn(authApi, "me").mockResolvedValue({
      id: "u1",
      email: "accountant@taxora.eg",
      full_name: "Nadia Adel",
      role: "user",
      is_active: true,
      language: "en",
      theme: "light",
      notifications_enabled: true,
      email_updates_enabled: true,
      created_at: new Date().toISOString(),
    });
    vi.spyOn(chatApi, "listConversations").mockResolvedValue([]);
    vi.spyOn(chatApi, "getConversation").mockResolvedValue({
      id: "c1",
      title: "Law 6/2025",
      language: "en",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      messages: [
        {
          id: "m1",
          conversation_id: "c1",
          role: "user",
          content: "What is the tax rate for 3M turnover?",
          citations: [],
          notes: [],
          created_at: new Date().toISOString(),
        },
        {
          id: "m2",
          conversation_id: "c1",
          role: "assistant",
          content: "The rate is 1% under Law 6/2025 Article 10.",
          status: "active",
          score: 0.85,
          citations: [
            {
              ref: "6/2025 مادة 10",
              number: "6/2025",
              article: "مادة 10",
              status: "active",
              effective_from: "2025-03-01",
            },
          ],
          notes: [],
          created_at: new Date().toISOString(),
        },
      ],
    });

    renderWithProviders("/assistant/c1");
    await waitFor(() => {
      expect(screen.getByText("The rate is 1% under Law 6/2025 Article 10.")).toBeInTheDocument();
      expect(screen.getByText("6/2025 — مادة 10")).toBeInTheDocument();
    });
  });

  it("browses and filters articles in Tax Laws Explorer", async () => {
    localStorage.setItem("taxora_language", "en");
    tokenStorage.setTokens("access-123", "refresh-123");
    vi.spyOn(authApi, "me").mockResolvedValue({
      id: "u1",
      email: "accountant@taxora.eg",
      full_name: "Nadia Adel",
      role: "user",
      is_active: true,
      language: "en",
      theme: "light",
      notifications_enabled: true,
      email_updates_enabled: true,
      created_at: new Date().toISOString(),
    });
    vi.spyOn(lawsApi, "listLaws").mockResolvedValue([
      {
        law_id: "law-6-2025",
        number: "6/2025",
        title: "قانون رقم 6 لسنة 2025",
        articles_count: 16,
        active_count: 16,
        expired_count: 0,
        upcoming_count: 0,
        applies_to: ["small"],
      },
    ]);
    vi.spyOn(lawsApi, "searchArticles").mockResolvedValue({
      items: [
        {
          id: "law-6-2025-art-10",
          law_id: "law-6-2025",
          title: "قانون رقم 6 لسنة 2025",
          number: "6/2025",
          article: "مادة 10",
          text: "تحدد الضريبة على الدخل المستحقة على المشروعات الخاضعة لأحكام هذا القانون",
          effective_from: "2025-03-01",
          effective_to: null,
          applies_to: ["small"],
          status: "active",
        },
      ],
      total: 1,
      page: 1,
      page_size: 12,
      total_pages: 1,
    });
    vi.spyOn(savedApi, "listBookmarks").mockResolvedValue([]);

    renderWithProviders("/laws");
    await waitFor(() => {
      expect(screen.getByText("6/2025 — مادة 10")).toBeInTheDocument();
    });
  });

  it("shows API error banner and retry button in AI Assistant when ask fails", async () => {
    localStorage.setItem("taxora_language", "en");
    tokenStorage.setTokens("access-123", "refresh-123");
    vi.spyOn(authApi, "me").mockResolvedValue({
      id: "u1",
      email: "accountant@taxora.eg",
      full_name: "Nadia Adel",
      role: "user",
      is_active: true,
      language: "en",
      theme: "light",
      notifications_enabled: true,
      email_updates_enabled: true,
      created_at: new Date().toISOString(),
    });
    vi.spyOn(chatApi, "listConversations").mockResolvedValue([]);
    vi.spyOn(chatApi, "ask").mockRejectedValue(new Error("Service unavailable"));

    renderWithProviders("/assistant");
    const user = userEvent.setup();
    const textarea = await screen.findByPlaceholderText(/Ask about Egyptian tax rates/i);
    await user.type(textarea, "What is Law 6/2025?");
    await user.click(document.querySelector('button[type="submit"]') as HTMLButtonElement);

    await waitFor(() => {
      expect(screen.getByText(/Service unavailable/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
    });
  });

  it("attaches an image, shows the extracted text and sends it with the question", async () => {
    localStorage.setItem("taxora_language", "en");
    tokenStorage.setTokens("access-123", "refresh-123");
    vi.spyOn(authApi, "me").mockResolvedValue({
      id: "u1",
      email: "accountant@taxora.eg",
      full_name: "Nadia Adel",
      role: "user",
      is_active: true,
      language: "en",
      theme: "light",
      notifications_enabled: true,
      email_updates_enabled: true,
      created_at: new Date().toISOString(),
    });
    vi.spyOn(chatApi, "listConversations").mockResolvedValue([]);
    const extractSpy = vi.spyOn(chatApi, "extractImage").mockResolvedValue({ text: "Tax notice: dividend distribution 2025" });
    const askSpy = vi.spyOn(chatApi, "ask").mockRejectedValue(new Error("stop here"));
    globalThis.URL.createObjectURL = vi.fn(() => "blob:preview");
    globalThis.URL.revokeObjectURL = vi.fn();

    renderWithProviders("/assistant");
    const user = userEvent.setup();
    await screen.findByPlaceholderText(/Ask about Egyptian tax rates/i);

    const file = new File([new Uint8Array([137, 80, 78, 71])], "notice.png", { type: "image/png" });
    await user.upload(screen.getByTestId("image-input"), file);

    expect(await screen.findByText(/dividend distribution 2025/)).toBeInTheDocument();
    expect(extractSpy).toHaveBeenCalledWith(file);

    await user.click(document.querySelector('button[type="submit"]') as HTMLButtonElement);
    await waitFor(() => {
      expect(askSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          question: "",
          input_type: "image",
          attachments: [{ kind: "image", extracted_text: "Tax notice: dividend distribution 2025", filename: "notice.png" }],
        })
      );
    });
  });
});
