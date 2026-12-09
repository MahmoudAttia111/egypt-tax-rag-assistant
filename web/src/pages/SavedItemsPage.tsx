import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Folder,
  Loader2,
  MessageSquareText,
  Search,
  Trash2,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { savedApi } from "@/services/api";
import { isArabicText } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StatusBadge } from "@/components/StatusBadge";

export function SavedItemsPage() {
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"articles" | "answers">("articles");
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState("");

  const { data: bookmarks = [], isLoading: bmLoading } = useQuery({
    queryKey: ["bookmarks", search, folder],
    queryFn: () => savedApi.listBookmarks({ q: search || undefined, folder: folder || undefined }),
  });

  const { data: savedAnswers = [], isLoading: saLoading } = useQuery({
    queryKey: ["saved-answers", search, folder],
    queryFn: () => savedApi.listSavedAnswers({ q: search || undefined, folder: folder || undefined }),
  });

  const deleteBookmark = useMutation({
    mutationFn: (id: string) => savedApi.deleteBookmark(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      queryClient.invalidateQueries({ queryKey: ["user-dashboard"] });
    },
  });

  const deleteSavedAnswer = useMutation({
    mutationFn: (id: string) => savedApi.deleteSavedAnswer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-answers"] });
      queryClient.invalidateQueries({ queryKey: ["user-dashboard"] });
    },
  });

  const updateBookmarkFolder = useMutation({
    mutationFn: ({ id, nextFolder }: { id: string; nextFolder: string }) =>
      savedApi.updateBookmark(id, { folder: nextFolder }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bookmarks"] }),
  });

  const folders = Array.from(
    new Set([
      ...bookmarks.map((b) => b.folder),
      ...savedAnswers.map((s) => s.folder),
    ])
  ).filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B4A] dark:text-white">
          {language === "ar" ? "المحفوظات والمراجع" : "Saved Items"}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {language === "ar"
            ? "نظم المواد القانونية والإجابات الضريبية المحفوظة في مجلدات."
            : "Organize and search your bookmarked tax articles and saved AI answers."}
        </p>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111C30]">
          <button
            type="button"
            onClick={() => setTab("articles")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === "articles"
                ? "bg-[#142B4A] text-white dark:bg-[#2563EB]"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>
              {language === "ar" ? `المواد المحفوظة (${bookmarks.length})` : `Bookmarked Articles (${bookmarks.length})`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("answers")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === "answers"
                ? "bg-[#142B4A] text-white dark:bg-[#2563EB]"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            <span>
              {language === "ar" ? `الإجابات المحفوظة (${savedAnswers.length})` : `Saved Answers (${savedAnswers.length})`}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={language === "ar" ? "بحث في المحفوظات..." : "Search saved items..."}
              className="w-60 ps-9"
            />
          </div>
          <select
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">{language === "ar" ? "كل المجلدات" : "All Folders"}</option>
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bookmarked Articles */}
      {tab === "articles" && (
        <>
          {bmLoading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
            </div>
          ) : bookmarks.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-slate-500">
                {language === "ar" ? "لا توجد مواد محفوظة بعد." : "No bookmarked articles yet."}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {bookmarks.map((b) => (
                <Card key={b.id}>
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#142B4A] dark:text-blue-300">
                          {b.law_number} — {b.article_label}
                        </div>
                        <p className="text-xs text-slate-500">{b.article_title}</p>
                      </div>
                      <StatusBadge status={b.article_status} />
                    </div>

                    {b.article_text && (
                      <p dir="rtl" className="line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                        {b.article_text}
                      </p>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <Folder className="h-3.5 w-3.5 text-[#14B8A6]" />
                        <select
                          value={b.folder}
                          onChange={(e) =>
                            updateBookmarkFolder.mutate({ id: b.id, nextFolder: e.target.value })
                          }
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="General">General</option>
                          <option value="Law 5/2025">Law 5/2025</option>
                          <option value="Law 6/2025">Law 6/2025</option>
                          <option value="Client Review">Client Review</option>
                        </select>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600"
                        onClick={() => deleteBookmark.mutate(b.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* Saved Answers */}
      {tab === "answers" && (
        <>
          {saLoading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
            </div>
          ) : savedAnswers.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-slate-500">
                {language === "ar" ? "لا توجد إجابات محفوظة بعد." : "No saved answers yet."}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {savedAnswers.map((item) => (
                <Card key={item.id}>
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-[#142B4A] dark:text-white">
                          {item.title || item.question}
                        </h3>
                        <p dir={isArabicText(item.question) ? "rtl" : "ltr"} className="mt-1 text-xs text-slate-500">
                          {item.question}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="neutral">{item.folder}</Badge>
                        {item.status && <StatusBadge status={item.status} />}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-600"
                          onClick={() => deleteSavedAnswer.mutate(item.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div
                      dir={isArabicText(item.answer) ? "rtl" : "ltr"}
                      className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-relaxed dark:bg-slate-900/70"
                    >
                      {item.answer}
                    </div>

                    {item.citations.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {item.citations.map((c, idx) => (
                          <Badge key={idx} variant="info">
                            {c.ref}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
