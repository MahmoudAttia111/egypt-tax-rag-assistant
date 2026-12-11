import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Edit2,
  ImageIcon,
  Loader2,
  MessageSquarePlus,
  Mic,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { chatApi, savedApi } from "@/services/api";
import { extractApiError } from "@/services/apiClient";
import { t } from "@/lib/i18n";
import { cn, isArabicText } from "@/lib/utils";
import type { CitationItem, MessageItem } from "@/types/api";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StatusBadge } from "@/components/StatusBadge";
import { ChatComposer, type ComposerPayload } from "@/components/ChatComposer";

function UserAttachments({ msg }: { msg: MessageItem }) {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const attachments = msg.attachments || [];
  if (msg.input_type !== "image" && msg.input_type !== "voice" && msg.input_type !== "document") return null;
  const image = attachments.find((a) => a.kind === "image" || a.kind === "document");
  const isFile = msg.input_type !== "voice";
  return (
    <div className="mt-2 border-t border-white/20 pt-2 text-[11px] text-white/80">
      <span className="inline-flex items-center gap-1 font-semibold">
        {isFile ? <ImageIcon className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
        {isFile
          ? image?.filename || (language === "ar" ? "ملف مرفق" : "Attached file")
          : t(language, "transcribedFromVoice")}
      </span>
      {image && (
        <button type="button" onClick={() => setOpen((v) => !v)} className="ms-2 underline">
          {open ? (language === "ar" ? "إخفاء" : "Hide") : t(language, image.kind === "image" ? "extractedFromImage" : "extractedFromDocument")}
        </button>
      )}
      {open && image && (
        <p dir={isArabicText(image.extracted_text) ? "rtl" : "ltr"} className="mt-1 whitespace-pre-wrap text-white/90">
          {image.extracted_text}
        </p>
      )}
    </div>
  );
}

const STARTER_PROMPTS_AR = [
  "مشروعي حجم أعماله السنوي 3 مليون جنيه، نسبة الضريبة كام؟",
  "ما هي شروط الاستفادة من حوافز قانون 6 لسنة 2025؟",
  "هل توزيعات الأرباح للمشروعات الخاضعة لقانون 6/2025 تخضع للضريبة؟",
  "ما هي شروط إنهاء المنازعات الضريبية في قانون 5/2025؟",
];

const STARTER_PROMPTS_EN = [
  "What is the income tax rate for a business with EGP 3M annual turnover under Law 6/2025?",
  "What are the eligibility requirements for Law 6/2025 tax incentives?",
  "Are capital gains on machinery exempt under Law 6/2025?",
  "Is the dispute settlement deadline in Law 5/2025 still active?",
];

function CitationCard({ citation }: { citation: CitationItem }) {
  const { language } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-700 dark:bg-slate-900/70">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scale className="h-3.5 w-3.5 text-[#2563EB]" />
          <span className="text-xs font-bold text-[#142B4A] dark:text-blue-300">
            {citation.number ? `${citation.number} — ${citation.article || citation.ref}` : citation.ref}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={citation.status} />
          {citation.text_excerpt && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="text-[11px] font-semibold text-[#2563EB] hover:underline"
            >
              {expanded
                ? language === "ar"
                  ? "إخفاء النص"
                  : "Hide text"
                : language === "ar"
                  ? "النص الرسمي"
                  : "Official text"}
            </button>
          )}
        </div>
      </div>

      <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
        {citation.effective_from && (
          <span>
            {t(language, "effectiveFrom")}: <strong>{citation.effective_from}</strong>
          </span>
        )}
        {citation.effective_to && (
          <span>
            {t(language, "effectiveTo")}: <strong>{citation.effective_to}</strong>
          </span>
        )}
        {citation.deadline_note && <span className="text-amber-600 dark:text-amber-400">{citation.deadline_note}</span>}
      </div>

      {expanded && citation.text_excerpt && (
        <div
          dir="rtl"
          className="mt-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          {citation.text_excerpt}
        </div>
      )}
    </div>
  );
}

export function AssistantPage() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { language } = useLanguage();

  const [lastFailedPayload, setLastFailedPayload] = useState<ComposerPayload | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: conversations = [], isLoading: convsLoading } = useQuery({
    queryKey: ["conversations"],
    queryFn: chatApi.listConversations,
  });

  const { data: activeConv, isLoading: detailLoading } = useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: () => chatApi.getConversation(conversationId!),
    enabled: Boolean(conversationId),
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv?.messages.length]);

  const askMutation = useMutation({
    mutationFn: (payload: ComposerPayload) =>
      chatApi.ask({
        ...payload,
        conversation_id: conversationId,
        language,
      }),
    onSuccess: (res) => {
      setLastFailedPayload(null);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["user-dashboard"] });
      if (!conversationId) {
        navigate(`/assistant/${res.conversation_id}`, { replace: true });
      } else {
        queryClient.invalidateQueries({ queryKey: ["conversation", conversationId] });
      }
    },
    onError: (_err, payload) => {
      setLastFailedPayload(payload);
    },
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => chatApi.renameConversation(id, title),
    onSuccess: () => {
      setEditingConvId(null);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      if (conversationId) queryClient.invalidateQueries({ queryKey: ["conversation", conversationId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => chatApi.deleteConversation(id),
    onSuccess: (_data, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      if (conversationId === deletedId) navigate("/assistant", { replace: true });
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: (payload: { message_id: string; rating: "helpful" | "not_helpful" }) =>
      chatApi.submitFeedback(payload),
    onSuccess: () => {
      if (conversationId) queryClient.invalidateQueries({ queryKey: ["conversation", conversationId] });
    },
  });

  const saveAnswerMutation = useMutation({
    mutationFn: async (msg: MessageItem) => {
      const idx = activeConv?.messages.findIndex((m) => m.id === msg.id) ?? -1;
      const prevUserMsg = idx > 0 ? activeConv?.messages[idx - 1] : null;
      return savedApi.createSavedAnswer({
        message_id: msg.id,
        title: prevUserMsg?.content.slice(0, 80) || msg.content.slice(0, 80),
        question: prevUserMsg?.content || "",
        answer: msg.content,
        status: msg.status,
        citations: msg.citations,
        notes: msg.notes,
        folder: "General",
      });
    },
    onSuccess: (_res, msg) => {
      setSavedIds((prev) => ({ ...prev, [msg.id]: true }));
      queryClient.invalidateQueries({ queryKey: ["saved-answers"] });
      queryClient.invalidateQueries({ queryKey: ["user-dashboard"] });
    },
  });

  const handleSend = (payload: ComposerPayload) => {
    if (askMutation.isPending) return;
    askMutation.mutate(payload);
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const messages = activeConv?.messages || [];
  const starters = language === "ar" ? STARTER_PROMPTS_AR : STARTER_PROMPTS_EN;

  return (
    <div className="grid h-[calc(100vh-8.5rem)] gap-4 lg:grid-cols-12">
      {/* Conversations Sidebar */}
      <aside className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C30] lg:col-span-3">
        <div className="border-b border-slate-100 p-3 dark:border-slate-800">
          <Button
            variant="primary"
            className="w-full"
            onClick={() => navigate("/assistant")}
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>{t(language, "newConversation")}</span>
          </Button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {convsLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-500">
              {language === "ar" ? "لا توجد محادثات سابقة" : "No conversations yet"}
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={cn(
                  "group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition-colors",
                  conv.id === conversationId
                    ? "bg-[#142B4A]/10 font-semibold text-[#142B4A] dark:bg-[#2563EB]/20 dark:text-blue-200"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/60"
                )}
              >
                {editingConvId === conv.id ? (
                  <form
                    className="flex w-full items-center gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (editingTitle.trim()) {
                        renameMutation.mutate({ id: conv.id, title: editingTitle.trim() });
                      }
                    }}
                  >
                    <input
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      autoFocus
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-900"
                    />
                    <button type="submit" className="text-emerald-600">
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(`/assistant/${conv.id}`)}
                      className="min-w-0 flex-1 truncate text-start"
                    >
                      {conv.title}
                    </button>
                    <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingConvId(conv.id);
                          setEditingTitle(conv.title);
                        }}
                        className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-700"
                        aria-label="Rename conversation"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(conv.id)}
                        className="rounded p-1 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Panel */}
      <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C30] lg:col-span-9">
        {/* Disclaimer Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#14B8A6]" />
            <span>{t(language, "disclaimerShort")}</span>
          </div>
          <Badge variant="info" className="hidden shrink-0 sm:inline-flex">
            RAG + Effective Date Filter
          </Badge>
        </div>

        {/* Messages Area */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {detailLoading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" />
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#142B4A] to-[#2563EB] text-white shadow-md">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-xl font-bold text-[#142B4A] dark:text-white">
                {language === "ar" ? "اسأل Taxora AI عن القوانين الضريبية المصرية" : "Ask Taxora AI about Egyptian Tax Laws"}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {language === "ar"
                  ? "يمكنك السؤال بالعربية أو الإنجليزية مع عرض المواد القانونية وتواريخ السريان."
                  : "Ask in Arabic or English. Answers strictly cite indexed Egyptian laws and effective dates."}
              </p>
              <div className="mt-6 grid w-full gap-2.5 sm:grid-cols-2">
                {starters.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend({ question: prompt, input_type: "text", attachments: [] })}
                    dir={isArabicText(prompt) ? "rtl" : "ltr"}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-start text-xs font-medium text-slate-700 transition hover:border-[#2563EB] hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200 dark:hover:border-blue-500"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const msgIsArabic = isArabicText(msg.content);
              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div
                      dir={msgIsArabic ? "rtl" : "ltr"}
                      className="max-w-[82%] rounded-2xl rounded-te-sm bg-[#142B4A] px-4 py-3 text-sm leading-relaxed text-white shadow-sm dark:bg-[#2563EB]"
                    >
                      {msg.content}
                      <UserAttachments msg={msg} />
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700/80 dark:bg-[#0D1627] sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="default">
                        <Sparkles className="h-3 w-3" />
                        {t(language, "aiExplanation")}
                      </Badge>
                      {msg.status && <StatusBadge status={msg.status} />}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopy(msg.id, msg.content)}
                      >
                        {copiedId === msg.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedId === msg.id ? t(language, "copied") : t(language, "copy")}</span>
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={saveAnswerMutation.isPending || savedIds[msg.id]}
                        onClick={() => saveAnswerMutation.mutate(msg)}
                      >
                        {savedIds[msg.id] ? (
                          <BookmarkCheck className="h-3.5 w-3.5 text-[#14B8A6]" />
                        ) : (
                          <BookmarkPlus className="h-3.5 w-3.5" />
                        )}
                        <span>{savedIds[msg.id] ? t(language, "saved") : t(language, "save")}</span>
                      </Button>
                    </div>
                  </div>

                  {/* AI Generated Explanation */}
                  <div
                    dir={msgIsArabic ? "rtl" : "ltr"}
                    className="whitespace-pre-wrap text-sm leading-7 text-[#1E293B] dark:text-slate-100"
                  >
                    {msg.content}
                  </div>

                  {/* Warnings / Notes */}
                  {msg.notes && msg.notes.length > 0 && (
                    <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                      {msg.notes.map((n, idx) => (
                        <p key={idx} dir={isArabicText(n) ? "rtl" : "ltr"}>
                          • {n}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Official Legal Citations */}
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {t(language, "officialCitations")} ({msg.citations.length})
                      </div>
                      <div className="grid gap-2">
                        {msg.citations.map((cit, i) => (
                          <CitationCard key={`${msg.id}-cit-${i}`} citation={cit} />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Feedback */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => feedbackMutation.mutate({ message_id: msg.id, rating: "helpful" })}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs transition",
                        msg.feedback_rating === "helpful"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      )}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>{t(language, "helpful")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => feedbackMutation.mutate({ message_id: msg.id, rating: "not_helpful" })}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs transition",
                        msg.feedback_rating === "not_helpful"
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                          : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      )}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      <span>{t(language, "notHelpful")}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {askMutation.isPending && (
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
              <span>
                {language === "ar"
                  ? "جاري البحث في المواد القانونية والتحقق من تواريخ السريان..."
                  : "Searching Egyptian tax statutes and checking effective dates..."}
              </span>
            </div>
          )}

          {askMutation.isError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{extractApiError(askMutation.error)}</span>
              </div>
              {lastFailedPayload && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSend(lastFailedPayload)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t(language, "retry")}</span>
                </Button>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input: text, image or voice */}
        <ChatComposer language={language} isSending={askMutation.isPending} onSend={handleSend} />
      </section>
    </div>
  );
}
