export type Language = "ar" | "en";
export type ThemeMode = "light" | "dark" | "system";
export type ArticleStatus = "active" | "expired" | "not_yet" | "unknown";
export type AnswerStatus = "active" | "expired_only" | "upcoming_only" | "low_confidence" | "no_match" | "error";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "user" | "admin";
  profession?: string | null;
  is_active: boolean;
  language: Language;
  theme: ThemeMode;
  notifications_enabled: boolean;
  email_updates_enabled: boolean;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface CitationItem {
  ref: string;
  article_id?: string | null;
  law_id?: string | null;
  title?: string | null;
  number?: string | null;
  article?: string | null;
  status?: ArticleStatus | null;
  score?: number | null;
  effective_from?: string | null;
  effective_to?: string | null;
  deadline_note?: string | null;
  text_excerpt?: string | null;
  source_url?: string | null;
}

export interface ChatAskResponse {
  conversation_id: string;
  user_message_id: string;
  assistant_message_id: string;
  status: AnswerStatus;
  score?: number | null;
  answer: string;
  citations: CitationItem[];
  notes: string[];
  disclaimer: string;
}

export interface MessageItem {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  status?: AnswerStatus | null;
  score?: number | null;
  citations: CitationItem[];
  notes: string[];
  input_type?: InputType;
  attachments?: MessageAttachment[];
  feedback_rating?: "helpful" | "not_helpful" | null;
  created_at: string;
}

export type InputType = "text" | "voice" | "image" | "document";

export interface MessageAttachment {
  kind: "image" | "voice" | "document";
  extracted_text: string;
  filename?: string | null;
}

export interface ConversationSummary {
  id: string;
  title: string;
  language: Language;
  message_count: number;
  last_message_preview?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationDetail {
  id: string;
  title: string;
  language: Language;
  created_at: string;
  updated_at: string;
  messages: MessageItem[];
}

export interface LawSummary {
  law_id: string;
  number: string;
  title: string;
  year?: number | null;
  applies_to: string[];
  effective_from?: string | null;
  effective_to?: string | null;
  effective_note?: string | null;
  source_url?: string | null;
  articles_count: number;
  active_count: number;
  expired_count: number;
  upcoming_count: number;
}

export interface ArticleItem {
  id: string;
  law_id: string;
  title: string;
  number: string;
  article: string;
  text: string;
  effective_from?: string | null;
  effective_to?: string | null;
  effective_note?: string | null;
  deadline_note?: string | null;
  applies_to: string[];
  source_url?: string | null;
  status: ArticleStatus;
}

export interface PaginatedArticlesResponse {
  items: ArticleItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface BookmarkItem {
  id: string;
  article_id: string;
  law_id: string;
  law_number: string;
  article_label: string;
  folder: string;
  note?: string | null;
  article_text?: string | null;
  article_title?: string | null;
  article_status?: ArticleStatus | null;
  effective_from?: string | null;
  effective_to?: string | null;
  created_at: string;
}

export interface SavedAnswerItem {
  id: string;
  message_id?: string | null;
  title?: string | null;
  question: string;
  answer: string;
  status?: AnswerStatus | null;
  citations: CitationItem[];
  notes: string[];
  folder: string;
  created_at: string;
}

export interface DashboardSummary {
  total_questions_asked: number;
  total_conversations: number;
  total_bookmarks: number;
  total_saved_answers: number;
  recent_conversations: ConversationSummary[];
  recently_viewed_articles: ArticleItem[];
  available_laws: LawSummary[];
  upcoming_or_expiring_notices: ArticleItem[];
}

export interface AdminStats {
  total_users: number;
  active_users: number;
  total_conversations: number;
  total_ai_requests: number;
  active_answers_count: number;
  expired_only_count: number;
  low_confidence_count: number;
  no_match_count: number;
  error_count: number;
  avg_latency_ms: number;
  total_articles_indexed: number;
  total_laws_count: number;
  helpful_feedback_count: number;
  not_helpful_feedback_count: number;
  requests_by_status: Record<string, number>;
  ingestion_jobs_summary: Record<string, number>;
}

export interface AdminUserItem {
  id: string;
  email: string;
  full_name: string;
  role: "user" | "admin";
  profession?: string | null;
  is_active: boolean;
  language: Language;
  created_at: string;
  questions_count: number;
}

export interface AIRequestLogItem {
  id: string;
  user_id?: string | null;
  endpoint: string;
  status: string;
  score?: number | null;
  latency_ms: number;
  language?: string | null;
  error_message?: string | null;
  created_at: string;
}

export interface IngestionJobItem {
  id: string;
  law_id: string;
  law_number: string;
  law_title: string;
  filename: string;
  status: "pending" | "processing" | "completed" | "failed";
  articles_count: number;
  warnings: string[];
  error_message?: string | null;
  created_at: string;
  completed_at?: string | null;
}
