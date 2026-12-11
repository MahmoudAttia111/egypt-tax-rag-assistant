import { apiClient } from "./apiClient";
import type {
  AdminStats,
  AdminUserItem,
  AIRequestLogItem,
  ArticleItem,
  AuthTokenResponse,
  BookmarkItem,
  ChatAskResponse,
  ConversationDetail,
  ConversationSummary,
  DashboardSummary,
  IngestionJobItem,
  InputType,
  Language,
  LawSummary,
  MessageAttachment,
  PaginatedArticlesResponse,
  SavedAnswerItem,
  ThemeMode,
  User,
} from "@/types/api";

export const authApi = {
  register: (data: {
    email: string;
    password: string;
    full_name: string;
    profession?: string;
    language: Language;
  }) => apiClient.post<AuthTokenResponse>("/api/v1/auth/register", data).then((r) => r.data),

  login: (data: { email: string; password: string }) =>
    apiClient.post<AuthTokenResponse>("/api/v1/auth/login", data).then((r) => r.data),

  me: () => apiClient.get<User>("/api/v1/auth/me").then((r) => r.data),

  forgotPassword: (email: string) =>
    apiClient
      .post<{ message: string; reset_token_preview?: string | null }>("/api/v1/auth/forgot-password", { email })
      .then((r) => r.data),

  resetPassword: (data: { token: string; new_password: string }) =>
    apiClient.post<{ message: string }>("/api/v1/auth/reset-password", data).then((r) => r.data),
};

export const chatApi = {
  ask: (data: {
    question: string;
    conversation_id?: string;
    language?: Language;
    as_of_date?: string;
    input_type?: InputType;
    attachments?: MessageAttachment[];
  }) => apiClient.post<ChatAskResponse>("/api/v1/chat/ask", data).then((r) => r.data),

  transcribe: (file: Blob, filename: string, language?: Language) => {
    const form = new FormData();
    form.append("file", file, filename);
    if (language) form.append("language", language);
    return apiClient
      .post<{ text: string }>("/api/v1/chat/transcribe", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 90000,
      })
      .then((r) => r.data);
  },

  extractDocument: (file: File) => {
    const form = new FormData();
    form.append("file", file, file.name);
    return apiClient
      .post<{ text: string }>("/api/v1/chat/extract-document", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 180000,
      })
      .then((r) => r.data);
  },

  extractImage: (file: File) => {
    const form = new FormData();
    form.append("file", file, file.name);
    return apiClient
      .post<{ text: string }>("/api/v1/chat/extract-image", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 90000,
      })
      .then((r) => r.data);
  },

  listConversations: () =>
    apiClient.get<ConversationSummary[]>("/api/v1/chat/conversations").then((r) => r.data),

  createConversation: (data: { title?: string; language: Language }) =>
    apiClient.post<ConversationSummary>("/api/v1/chat/conversations", data).then((r) => r.data),

  getConversation: (id: string) =>
    apiClient.get<ConversationDetail>(`/api/v1/chat/conversations/${id}`).then((r) => r.data),

  renameConversation: (id: string, title: string) =>
    apiClient.patch<ConversationSummary>(`/api/v1/chat/conversations/${id}`, { title }).then((r) => r.data),

  deleteConversation: (id: string) =>
    apiClient.delete(`/api/v1/chat/conversations/${id}`).then(() => undefined),

  submitFeedback: (data: { message_id: string; rating: "helpful" | "not_helpful"; comment?: string }) =>
    apiClient.post("/api/v1/chat/feedback", data).then((r) => r.data),
};

export const lawsApi = {
  listLaws: () => apiClient.get<LawSummary[]>("/api/v1/laws").then((r) => r.data),

  searchArticles: (params: {
    q?: string;
    law_id?: string;
    law_number?: string;
    article_number?: string;
    year?: number;
    applies_to?: string;
    effective_status?: string;
    page?: number;
    page_size?: number;
  }) => apiClient.get<PaginatedArticlesResponse>("/api/v1/laws/articles", { params }).then((r) => r.data),

  getArticle: (id: string) =>
    apiClient.get<ArticleItem>(`/api/v1/laws/articles/${id}`).then((r) => r.data),
};

export const savedApi = {
  listBookmarks: (params?: { q?: string; folder?: string }) =>
    apiClient.get<BookmarkItem[]>("/api/v1/bookmarks", { params }).then((r) => r.data),

  createBookmark: (data: { article_id: string; folder?: string; note?: string }) =>
    apiClient.post<BookmarkItem>("/api/v1/bookmarks", data).then((r) => r.data),

  updateBookmark: (id: string, data: { folder?: string; note?: string }) =>
    apiClient.patch<BookmarkItem>(`/api/v1/bookmarks/${id}`, data).then((r) => r.data),

  deleteBookmark: (id: string) =>
    apiClient.delete(`/api/v1/bookmarks/${id}`).then(() => undefined),

  listSavedAnswers: (params?: { q?: string; folder?: string }) =>
    apiClient.get<SavedAnswerItem[]>("/api/v1/saved-answers", { params }).then((r) => r.data),

  createSavedAnswer: (data: {
    message_id?: string;
    title?: string;
    question: string;
    answer: string;
    status?: string | null;
    citations?: unknown[];
    notes?: string[];
    folder?: string;
  }) => apiClient.post<SavedAnswerItem>("/api/v1/saved-answers", data).then((r) => r.data),

  updateSavedAnswer: (id: string, data: { title?: string; folder?: string }) =>
    apiClient.patch<SavedAnswerItem>(`/api/v1/saved-answers/${id}`, data).then((r) => r.data),

  deleteSavedAnswer: (id: string) =>
    apiClient.delete(`/api/v1/saved-answers/${id}`).then(() => undefined),
};

export const usersApi = {
  dashboard: () => apiClient.get<DashboardSummary>("/api/v1/users/dashboard").then((r) => r.data),

  updateProfile: (data: { full_name?: string; profession?: string }) =>
    apiClient.patch<User>("/api/v1/users/profile", data).then((r) => r.data),

  updatePreferences: (data: {
    language?: Language;
    theme?: ThemeMode;
    notifications_enabled?: boolean;
    email_updates_enabled?: boolean;
  }) => apiClient.patch<User>("/api/v1/users/preferences", data).then((r) => r.data),

  changePassword: (data: { current_password: string; new_password: string }) =>
    apiClient.post<{ message: string }>("/api/v1/users/change-password", data).then((r) => r.data),

  deleteAccount: () => apiClient.delete("/api/v1/users/account").then(() => undefined),
};

export const adminApi = {
  stats: () => apiClient.get<AdminStats>("/api/v1/admin/stats").then((r) => r.data),

  users: () => apiClient.get<AdminUserItem[]>("/api/v1/admin/users").then((r) => r.data),

  updateUser: (id: string, data: { role?: "user" | "admin"; is_active?: boolean }) =>
    apiClient.patch<AdminUserItem>(`/api/v1/admin/users/${id}`, data).then((r) => r.data),

  aiRequests: (params?: { status?: string; limit?: number }) =>
    apiClient.get<AIRequestLogItem[]>("/api/v1/admin/ai-requests", { params }).then((r) => r.data),

  laws: () => apiClient.get<LawSummary[]>("/api/v1/admin/laws").then((r) => r.data),

  ingestionJobs: (status?: string) =>
    apiClient.get<IngestionJobItem[]>("/api/v1/admin/ingestion-jobs", { params: status ? { status } : undefined }).then((r) => r.data),

  ingestLawPdf: (formData: FormData) =>
    apiClient
      .post<IngestionJobItem>("/api/v1/admin/laws/ingest", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data),

  reloadRag: () => apiClient.post("/api/v1/admin/rag/reload").then((r) => r.data),
};
