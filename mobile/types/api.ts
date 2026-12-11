export type Language = "ar" | "en";
export type ThemeMode = "light" | "dark" | "system";
export type ArticleStatus = "active" | "expired" | "not_yet" | "unknown";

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
}

export interface ChatAskResponse {
  conversation_id: string;
  user_message_id: string;
  assistant_message_id: string;
  status: string;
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
  status?: string | null;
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

/** A local file picked or recorded on the device, ready to upload. */
export interface LocalMediaFile {
  uri: string;
  name: string;
  type: string;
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
  status?: string | null;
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
