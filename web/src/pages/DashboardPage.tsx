import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  CalendarClock,
  Loader2,
  MessageSquareText,
  Sparkles,
} from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { usersApi } from "@/services/api";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate } from "@/lib/utils";

export function DashboardPage() {
  const { user } = useAuth();
  const { language, isRtl } = useLanguage();
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["user-dashboard"],
    queryFn: usersApi.dashboard,
  });

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#2563EB]" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-sm text-rose-600">
            {language === "ar" ? "تعذر تحميل بيانات لوحة التحكم." : "Failed to load dashboard data."}
          </p>
          <Button variant="outline" onClick={() => refetch()}>
            {language === "ar" ? "إعادة المحاولة" : "Retry"}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const chartData = data.available_laws.map((l) => ({
    name: l.number,
    active: l.active_count,
    expired: l.expired_count,
    upcoming: l.upcoming_count,
  }));

  const statCards = [
    {
      label: language === "ar" ? "إجمالي الأسئلة المطروحة" : "Total Questions Asked",
      value: data.total_questions_asked,
      icon: MessageSquareText,
      to: "/assistant",
    },
    {
      label: language === "ar" ? "المحادثات" : "Conversations",
      value: data.total_conversations,
      icon: Sparkles,
      to: "/assistant",
    },
    {
      label: language === "ar" ? "المواد المحفوظة" : "Bookmarked Articles",
      value: data.total_bookmarks,
      icon: Bookmark,
      to: "/saved",
    },
    {
      label: language === "ar" ? "التشريعات المتاحة" : "Available Tax Laws",
      value: data.available_laws.length,
      icon: BookOpen,
      to: "/laws",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#142B4A] to-[#2563EB] p-6 text-white shadow-md sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">
            {language === "ar" ? `مرحباً، ${user?.full_name}` : `Welcome back, ${user?.full_name}`}
          </h1>
          <p className="mt-1 text-sm text-blue-100">
            {language === "ar"
              ? "استعرض أحدث المحادثات، المواد القانونية، وحالة السريان الضريبية."
              : "Access your AI tax assistant, recent conversations, and indexed Egyptian tax legislation."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/assistant">
            <Button variant="teal">
              <Sparkles className="h-4 w-4" />
              <span>{language === "ar" ? "اسأل المساعد الذكي" : "Ask AI Assistant"}</span>
            </Button>
          </Link>
          <Link to="/laws">
            <Button variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20">
              {language === "ar" ? "استكشف القوانين" : "Browse Laws"}
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <Link key={s.label} to={s.to}>
              <Card className="hover:border-[#2563EB]/40 hover:shadow-md">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{s.label}</p>
                    <p className="mt-1 text-2xl font-extrabold text-[#142B4A] dark:text-white">{s.value}</p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB]/10 text-[#2563EB]">
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Conversations */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <h2 className="font-bold text-[#142B4A] dark:text-white">
              {language === "ar" ? "المحادثات الأخيرة" : "Recent Conversations"}
            </h2>
            <Link to="/assistant" className="text-xs font-semibold text-[#2563EB] hover:underline">
              {language === "ar" ? "عرض الكل" : "View all"}
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
            {data.recent_conversations.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                {language === "ar"
                  ? "لم تبدأ أي محادثة بعد. جرب طرح سؤالك الضريبي الأول!"
                  : "No conversations yet. Start by asking your first tax question!"}
              </div>
            ) : (
              data.recent_conversations.map((conv) => (
                <Link
                  key={conv.id}
                  to={`/assistant/${conv.id}`}
                  className="flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#1E293B] dark:text-white">
                      {conv.title}
                    </div>
                    {conv.last_message_preview && (
                      <div className="mt-0.5 truncate text-xs text-slate-500">
                        {conv.last_message_preview}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs text-slate-400">
                    <span>{formatDate(conv.updated_at, language)}</span>
                    <ArrowIcon className="h-4 w-4" />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Indexed Laws Analytics Chart */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <h2 className="font-bold text-[#142B4A] dark:text-white">
              {language === "ar" ? "حالة المواد القانونية المفهرسة" : "Indexed Articles by Effective Status"}
            </h2>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} allowDecimals={false} />
                  <Tooltip />
                  <Bar
                    dataKey="active"
                    name={language === "ar" ? "سارية" : "Active"}
                    fill="#14B8A6"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="expired"
                    name={language === "ar" ? "منتهية" : "Expired"}
                    fill="#F43F5E"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recently Viewed + Statutory Notices */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="font-bold text-[#142B4A] dark:text-white">
              {language === "ar" ? "المواد المشاهدة مؤخراً" : "Recently Viewed Tax Articles"}
            </h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recently_viewed_articles.length === 0 ? (
              <p className="text-sm text-slate-500">
                {language === "ar" ? "تصفح القوانين الضريبية لعرضها هنا." : "Open any article in Tax Laws Explorer to see it here."}
              </p>
            ) : (
              data.recently_viewed_articles.map((art) => (
                <Link
                  key={art.id}
                  to={`/laws?article=${encodeURIComponent(art.id)}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
                >
                  <div>
                    <div className="text-sm font-bold text-[#142B4A] dark:text-blue-300">
                      {art.number} — {art.article}
                    </div>
                    <div className="line-clamp-1 text-xs text-slate-500">{art.title}</div>
                  </div>
                  <StatusBadge status={art.status} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <CalendarClock className="h-4 w-4 text-amber-500" />
            <h2 className="font-bold text-[#142B4A] dark:text-white">
              {language === "ar" ? "تنبيهات المهل وسريان المواد" : "Statutory Deadline & Status Notices"}
            </h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.upcoming_or_expiring_notices.length === 0 ? (
              <p className="text-sm text-slate-500">
                {language === "ar" ? "لا توجد مهل منتهية مسجلة." : "No deadline notices found."}
              </p>
            ) : (
              data.upcoming_or_expiring_notices.slice(0, 5).map((art) => (
                <div
                  key={art.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-[#142B4A] dark:text-white">
                      {art.number} — {art.article}
                    </div>
                    {art.deadline_note && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{art.deadline_note}</p>
                    )}
                    {art.effective_to && (
                      <Badge variant="neutral">
                        {language === "ar" ? `حتى ${art.effective_to}` : `Until ${art.effective_to}`}
                      </Badge>
                    )}
                  </div>
                  <StatusBadge status={art.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
