import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Scale,
  Search,
  X,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { lawsApi, savedApi } from "@/services/api";
import { t } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StatusBadge } from "@/components/StatusBadge";
import type { ArticleItem } from "@/types/api";

export function LawsExplorerPage() {
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState("");
  const [lawNumber, setLawNumber] = useState("");
  const [articleNumber, setArticleNumber] = useState("");
  const [year, setYear] = useState("");
  const [appliesTo, setAppliesTo] = useState("");
  const [effectiveStatus, setEffectiveStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(
    searchParams.get("article")
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data: laws = [] } = useQuery({
    queryKey: ["laws-list"],
    queryFn: lawsApi.listLaws,
  });

  const { data: articlesPage, isLoading } = useQuery({
    queryKey: ["laws-articles", q, lawNumber, articleNumber, year, appliesTo, effectiveStatus, page],
    queryFn: () =>
      lawsApi.searchArticles({
        q: q || undefined,
        law_number: lawNumber || undefined,
        article_number: articleNumber || undefined,
        year: year ? Number(year) : undefined,
        applies_to: appliesTo || undefined,
        effective_status: effectiveStatus || undefined,
        page,
        page_size: 12,
      }),
  });

  const { data: bookmarks = [] } = useQuery({
    queryKey: ["bookmarks"],
    queryFn: () => savedApi.listBookmarks(),
  });

  const { data: selectedArticle, isLoading: detailLoading } = useQuery({
    queryKey: ["article-detail", selectedArticleId],
    queryFn: () => lawsApi.getArticle(selectedArticleId!),
    enabled: Boolean(selectedArticleId),
  });

  useEffect(() => {
    if (selectedArticleId) {
      queryClient.invalidateQueries({ queryKey: ["user-dashboard"] });
    }
  }, [selectedArticleId, queryClient]);

  const bookmarkMap = new Map(bookmarks.map((b) => [b.article_id, b]));

  const toggleBookmarkMutation = useMutation({
    mutationFn: async (article: ArticleItem) => {
      const existing = bookmarkMap.get(article.id);
      if (existing) {
        await savedApi.deleteBookmark(existing.id);
      } else {
        await savedApi.createBookmark({ article_id: article.id, folder: "General" });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      queryClient.invalidateQueries({ queryKey: ["user-dashboard"] });
    },
  });

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const openArticle = (id: string) => {
    setSelectedArticleId(id);
    setSearchParams({ article: id });
  };

  const closeArticle = () => {
    setSelectedArticleId(null);
    setSearchParams({});
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B4A] dark:text-white">
          {t(language, "taxLaws")}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {language === "ar"
            ? "استعرض النصوص الأصلية للقوانين الضريبية المصرية وفترات سريانها الفعلية."
            : "Browse original Egyptian tax statutes, effective dates, and statutory deadlines."}
        </p>
      </div>

      {/* Laws Overview Chips */}
      <div className="grid gap-4 md:grid-cols-2">
        {laws.map((law) => (
          <Card
            key={law.law_id}
            className={`cursor-pointer transition ${
              lawNumber === law.number ? "ring-2 ring-[#2563EB]" : ""
            }`}
            onClick={() => {
              setLawNumber(lawNumber === law.number ? "" : law.number);
              setPage(1);
            }}
          >
            <CardContent className="space-y-2 p-5">
              <div className="flex items-center justify-between">
                <Badge variant="default">
                  {language === "ar" ? `قانون ${law.number}` : `Law ${law.number}`}
                </Badge>
                <span className="text-xs text-slate-500">
                  {law.articles_count} {language === "ar" ? "مادة" : "articles"}
                </span>
              </div>
              <h3 dir="rtl" className="text-sm font-bold text-[#142B4A] dark:text-white">
                {law.title}
              </h3>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="success">{law.active_count} {language === "ar" ? "ساري" : "Active"}</Badge>
                {law.expired_count > 0 && (
                  <Badge variant="danger">{law.expired_count} {language === "ar" ? "منتهي" : "Expired"}</Badge>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder={t(language, "searchLawsPlaceholder")}
              className="ps-9"
            />
          </div>
          <Input
            value={articleNumber}
            onChange={(e) => {
              setArticleNumber(e.target.value);
              setPage(1);
            }}
            placeholder={language === "ar" ? "رقم المادة (مثال: 10)" : "Article # (e.g. 10)"}
          />
          <select
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">{t(language, "allYears")}</option>
            <option value="2025">2025</option>
          </select>
          <select
            value={appliesTo}
            onChange={(e) => {
              setAppliesTo(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">{t(language, "allTypes")}</option>
            <option value="all">{language === "ar" ? "عام (جميع الممولين)" : "General (All)"}</option>
            <option value="small">{language === "ar" ? "المشروعات <= 20 مليون" : "SMEs <= 20M"}</option>
          </select>
          <select
            value={effectiveStatus}
            onChange={(e) => {
              setEffectiveStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">{t(language, "allStatuses")}</option>
            <option value="active">{language === "ar" ? "ساري" : "Active"}</option>
            <option value="expired">{language === "ar" ? "منتهي الصلاحية" : "Expired"}</option>
            <option value="not_yet">{language === "ar" ? "قادم" : "Upcoming"}</option>
          </select>
        </CardContent>
      </Card>

      {/* Articles List */}
      {isLoading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" />
        </div>
      ) : !articlesPage || articlesPage.items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500">
            {language === "ar" ? "لم يتم العثور على مواد مطابقة لمعايير البحث." : "No matching tax articles found."}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {articlesPage.items.map((art) => {
              const isBookmarked = bookmarkMap.has(art.id);
              return (
                <Card key={art.id} className="flex flex-col justify-between">
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Scale className="h-4 w-4 text-[#2563EB]" />
                          <span className="font-bold text-[#142B4A] dark:text-blue-300">
                            {art.number} — {art.article}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs text-slate-500">{art.title}</p>
                      </div>
                      <StatusBadge status={art.status} />
                    </div>

                    <p dir="rtl" className="line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      {art.text}
                    </p>

                    <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
                      {art.effective_from && (
                        <span>{t(language, "effectiveFrom")}: {art.effective_from}</span>
                      )}
                      {art.effective_to && (
                        <span>• {t(language, "effectiveTo")}: {art.effective_to}</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <Button variant="outline" size="sm" onClick={() => openArticle(art.id)}>
                        {language === "ar" ? "قراءة النص الكامل" : "View Full Article"}
                      </Button>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopy(art.id, `${art.number} - ${art.article}\n${art.text}`)}
                        >
                          {copiedId === art.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{copiedId === art.id ? t(language, "copied") : t(language, "copy")}</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleBookmarkMutation.mutate(art)}
                        >
                          {isBookmarked ? (
                            <BookmarkCheck className="h-4 w-4 text-[#14B8A6]" />
                          ) : (
                            <Bookmark className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          {articlesPage.total_pages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {language === "ar" ? "السابق" : "Previous"}
              </Button>
              <span className="text-xs text-slate-500">
                {page} / {articlesPage.total_pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= articlesPage.total_pages}
                onClick={() => setPage((p) => p + 1)}
              >
                {language === "ar" ? "التالي" : "Next"}
              </Button>
            </div>
          )}
        </>
      )}

      {/* Article Details Modal */}
      {selectedArticleId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#111C30]">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-[#142B4A] dark:text-white">
                  {selectedArticle ? `${selectedArticle.number} — ${selectedArticle.article}` : "..."}
                </h2>
                <p dir="rtl" className="mt-1 text-xs text-slate-500">
                  {selectedArticle?.title}
                </p>
              </div>
              <button type="button" onClick={closeArticle} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading || !selectedArticle ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={selectedArticle.status} />
                  {selectedArticle.effective_from && (
                    <Badge variant="neutral">
                      {t(language, "effectiveFrom")}: {selectedArticle.effective_from}
                    </Badge>
                  )}
                  {selectedArticle.effective_to && (
                    <Badge variant="warning">
                      {t(language, "effectiveTo")}: {selectedArticle.effective_to}
                    </Badge>
                  )}
                </div>

                {selectedArticle.deadline_note && (
                  <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    {selectedArticle.deadline_note}
                  </div>
                )}

                <div
                  dir="rtl"
                  className="whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-8 text-[#1E293B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {selectedArticle.text}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  {selectedArticle.source_url ? (
                    <a
                      href={selectedArticle.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{language === "ar" ? "مصدر القانون الرسمي (PDF)" : "Official Law PDF Source"}</span>
                    </a>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(selectedArticle.id, selectedArticle.text)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedId === selectedArticle.id ? t(language, "copied") : t(language, "copy")}</span>
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => toggleBookmarkMutation.mutate(selectedArticle)}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      <span>
                        {bookmarkMap.has(selectedArticle.id)
                          ? t(language, "bookmarked")
                          : t(language, "bookmark")}
                      </span>
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
