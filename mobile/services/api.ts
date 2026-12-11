import { apiClient } from "./apiClient";
import type {
  ArticleItem,
  AuthTokenResponse,
  BookmarkItem,
  ChatAskResponse,
  ConversationDetail,
  ConversationSummary,
  DashboardSummary,
  InputType,
  Language,
  LocalMediaFile,
  MessageAttachment,
  LawSummary,
  PaginatedArticlesResponse,
  SavedAnswerItem,
  ThemeMode,
  User,
} from "@/types/api";

// React Native's FormData must reach the native layer untouched (axios would otherwise serialize it).
const MULTIPART = {
  headers: { "Content-Type": "multipart/form-data" },
  transformRequest: (body: unknown) => body,
  timeout: 90000,
};

export const mobileApi = {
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

  dashboard: () => apiClient.get<DashboardSummary>("/api/v1/users/dashboard").then((r) => r.data),

  updateProfile: (data: { full_name?: string; profession?: string }) =>
    apiClient.patch<User>("/api/v1/users/profile", data).then((r) => r.data),

  updatePreferences: (data: {
    language?: Language;
    theme?: ThemeMode;
    notifications_enabled?: boolean;
    email_updates_enabled?: boolean;
  }) => apiClient.patch<User>("/api/v1/users/preferences", data).then((r) => r.data),

  ask: (data: {
    question: string;
    conversation_id?: string;
    language?: Language;
    input_type?: InputType;
    attachments?: MessageAttachment[];
  }) => apiClient.post<ChatAskResponse>("/api/v1/chat/ask", data).then((r) => r.data),

  transcribe: (file: LocalMediaFile, language?: Language) => {
    const form = new FormData();
    form.append("file", file as unknown as Blob);
    if (language) form.append("language", language);
    return apiClient
      .post<{ text: string }>("/api/v1/chat/transcribe", form, MULTIPART)
      .then((r) => r.data);
  },

  extractDocument: (file: LocalMediaFile) => {
    const form = new FormData();
    form.append("file", file as unknown as Blob);
    return apiClient
      .post<{ text: string }>("/api/v1/chat/extract-document", form, { ...MULTIPART, timeout: 180000 })
      .then((r) => r.data);
  },

  extractImage: (file: LocalMediaFile) => {
    const form = new FormData();
    form.append("file", file as unknown as Blob);
    return apiClient
      .post<{ text: string }>("/api/v1/chat/extract-image", form, MULTIPART)
      .then((r) => r.data);
  },

  renameConversation: (id: string, title: string) =>
    apiClient.patch<ConversationSummary>(`/api/v1/chat/conversations/${id}`, { title }).then((r) => r.data),

  forgotPassword: (email: string) =>
    apiClient
      .post<{ message: string; reset_token_preview?: string | null }>("/api/v1/auth/forgot-password", { email })
      .then((r) => r.data),

  resetPassword: (data: { token: string; new_password: string }) =>
    apiClient.post<{ message: string }>("/api/v1/auth/reset-password", data).then((r) => r.data),

  listConversations: () =>
    apiClient.get<ConversationSummary[]>("/api/v1/chat/conversations").then((r) => r.data),

  getConversation: (id: string) =>
    apiClient.get<ConversationDetail>(`/api/v1/chat/conversations/${id}`).then((r) => r.data),

  deleteConversation: (id: string) =>
    apiClient.delete(`/api/v1/chat/conversations/${id}`).then(() => undefined),

  submitFeedback: (data: { message_id: string; rating: "helpful" | "not_helpful" }) =>
    apiClient.post("/api/v1/chat/feedback", data).then((r) => r.data),

  listLaws: () => apiClient.get<LawSummary[]>("/api/v1/laws").then((r) => r.data),

  searchArticles: (params: {
    q?: string;
    law_number?: string;
    effective_status?: string;
    page?: number;
    page_size?: number;
  }) => apiClient.get<PaginatedArticlesResponse>("/api/v1/laws/articles", { params }).then((r) => r.data),

  getArticle: (id: string) =>
    apiClient.get<ArticleItem>(`/api/v1/laws/articles/${id}`).then((r) => r.data),

  listBookmarks: () => apiClient.get<BookmarkItem[]>("/api/v1/bookmarks").then((r) => r.data),

  createBookmark: (data: { article_id: string; folder?: string }) =>
    apiClient.post<BookmarkItem>("/api/v1/bookmarks", data).then((r) => r.data),

  deleteBookmark: (id: string) => apiClient.delete(`/api/v1/bookmarks/${id}`).then(() => undefined),

  listSavedAnswers: () => apiClient.get<SavedAnswerItem[]>("/api/v1/saved-answers").then((r) => r.data),

  createSavedAnswer: (data: {
    message_id?: string;
    title?: string;
    question: string;
    answer: string;
    status?: string | null;
    citations?: unknown[];
    notes?: string[];
  }) => apiClient.post<SavedAnswerItem>("/api/v1/saved-answers", data).then((r) => r.data),

  deleteSavedAnswer: (id: string) =>
    apiClient.delete(`/api/v1/saved-answers/${id}`).then(() => undefined),
};
