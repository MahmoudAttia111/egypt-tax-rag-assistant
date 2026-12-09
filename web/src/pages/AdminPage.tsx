import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  FileUp,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLanguage } from "@/contexts/LanguageContext";
import { adminApi } from "@/services/api";
import { extractApiError } from "@/services/apiClient";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { formatDate } from "@/lib/utils";

export function AdminPage() {
  const { language } = useLanguage();
  const queryClient = useQueryClient();

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [lawId, setLawId] = useState("");
  const [lawNumber, setLawNumber] = useState("");
  const [lawTitle, setLawTitle] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: adminApi.stats,
  });

  const { data: users = [] } = useQuery({
    queryKey: ["admin-users"],
    queryFn: adminApi.users,
  });

  const { data: requests = [] } = useQuery({
    queryKey: ["admin-ai-requests"],
    queryFn: () => adminApi.aiRequests({ limit: 30 }),
  });

  const { data: jobs = [] } = useQuery({
    queryKey: ["admin-ingestion-jobs"],
    queryFn: () => adminApi.ingestionJobs(),
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, is_active, role }: { id: string; is_active?: boolean; role?: "user" | "admin" }) =>
      adminApi.updateUser(id, { is_active, role }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
  });

  const ingestMutation = useMutation({
    mutationFn: (formData: FormData) => adminApi.ingestLawPdf(formData),
    onSuccess: () => {
      setPdfFile(null);
      setLawId("");
      setLawNumber("");
      setLawTitle("");
      setEffectiveFrom("");
      setUploadError(null);
      queryClient.invalidateQueries({ queryKey: ["admin-ingestion-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      queryClient.invalidateQueries({ queryKey: ["laws-list"] });
    },
    onError: (err) => setUploadError(extractApiError(err)),
  });

  const reloadMutation = useMutation({
    mutationFn: adminApi.reloadRag,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-stats"] }),
  });

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile) return;
    const fd = new FormData();
    fd.append("file", pdfFile);
    fd.append("law_id", lawId);
    fd.append("law_number", lawNumber);
    fd.append("law_title", lawTitle);
    if (effectiveFrom) fd.append("effective_from", effectiveFrom);
    ingestMutation.mutate(fd);
  };

  if (statsLoading || !stats) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#2563EB]" />
      </div>
    );
  }

  const requestChartData = Object.entries(stats.requests_by_status).map(([k, v]) => ({
    status: k,
    count: v,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-6 w-6 text-[#2563EB]" />
          <h1 className="text-2xl font-bold text-[#142B4A] dark:text-white">
            {language === "ar" ? "لوحة تحكم الإدارة" : "Admin Console"}
          </h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => reloadMutation.mutate()} disabled={reloadMutation.isPending}>
          <RefreshCw className={`h-4 w-4 ${reloadMutation.isPending ? "animate-spin" : ""}`} />
          <span>{language === "ar" ? "إعادة تحميل فهرس RAG" : "Reload RAG Index"}</span>
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">{language === "ar" ? "إجمالي المستخدمين" : "Total Users"}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#142B4A] dark:text-white">{stats.total_users}</p>
            <p className="mt-1 text-[11px] text-emerald-600">{stats.active_users} {language === "ar" ? "نشط" : "active"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">{language === "ar" ? "طلبات الذكاء الاصطناعي" : "Total AI Requests"}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#142B4A] dark:text-white">{stats.total_ai_requests}</p>
            <p className="mt-1 text-[11px] text-slate-500">{stats.avg_latency_ms} ms avg</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">{language === "ar" ? "المواد المفهرسة" : "Indexed Articles"}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#142B4A] dark:text-white">{stats.total_articles_indexed}</p>
            <p className="mt-1 text-[11px] text-slate-500">{stats.total_laws_count} {language === "ar" ? "قوانين" : "laws"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">{language === "ar" ? "تقييمات المستخدمين" : "User Feedback"}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#14B8A6]">
              {stats.helpful_feedback_count} / {stats.helpful_feedback_count + stats.not_helpful_feedback_count}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">{language === "ar" ? "مفيد" : "helpful"}</p>
          </CardContent>
        </Card>
      </div>

      {/* Chart + PDF Ingestion Form */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center gap-2">
            <Activity className="h-4 w-4 text-[#2563EB]" />
            <h2 className="font-bold text-[#142B4A] dark:text-white">
              {language === "ar" ? "توزيع حالات طلبات الذكاء الاصطناعي" : "AI Requests by Outcome"}
            </h2>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={requestChartData}>
                  <XAxis dataKey="status" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center gap-2">
            <FileUp className="h-4 w-4 text-[#14B8A6]" />
            <h2 className="font-bold text-[#142B4A] dark:text-white">
              {language === "ar" ? "رفع وفهرسة قانون ضريبي جديد (PDF)" : "Upload & Ingest Tax Law PDF"}
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="grid gap-3 sm:grid-cols-2">
              {uploadError && (
                <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 sm:col-span-2">{uploadError}</div>
              )}
              <Input
                placeholder="law-7-2025"
                required
                value={lawId}
                onChange={(e) => setLawId(e.target.value)}
              />
              <Input
                placeholder="7/2025"
                required
                value={lawNumber}
                onChange={(e) => setLawNumber(e.target.value)}
              />
              <Input
                className="sm:col-span-2"
                placeholder={language === "ar" ? "عنوان القانون الرسمي" : "Official Law Title"}
                required
                value={lawTitle}
                onChange={(e) => setLawTitle(e.target.value)}
              />
              <Input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
              />
              <input
                type="file"
                accept=".pdf"
                required
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                className="text-xs file:me-3 file:rounded-lg file:border-0 file:bg-[#142B4A] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"
              />
              <div className="sm:col-span-2">
                <Button type="submit" disabled={ingestMutation.isPending}>
                  {ingestMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{language === "ar" ? "تشغيل المعالجة والفهرسة" : "Run PDF Ingestion"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Ingestion Jobs */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <h2 className="font-bold text-[#142B4A] dark:text-white">
            {language === "ar" ? "سجل وظائف المعالجة والمهام الفاشلة" : "PDF Ingestion Jobs & Failed Reviews"}
          </h2>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-start text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-3 text-start">Law</th>
                <th className="px-4 py-3 text-start">File</th>
                <th className="px-4 py-3 text-start">Status</th>
                <th className="px-4 py-3 text-start">Articles</th>
                <th className="px-4 py-3 text-start">Details / Errors</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                    {language === "ar" ? "لا توجد عمليات رفع مسجلة بعد." : "No ingestion jobs recorded yet."}
                  </td>
                </tr>
              ) : (
                jobs.map((j) => (
                  <tr key={j.id}>
                    <td className="px-4 py-3 font-semibold">{j.law_number}</td>
                    <td className="px-4 py-3">{j.filename}</td>
                    <td className="px-4 py-3">
                      <Badge variant={j.status === "completed" ? "success" : j.status === "failed" ? "danger" : "warning"}>
                        {j.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{j.articles_count}</td>
                    <td className="px-4 py-3 text-rose-600 dark:text-rose-400">
                      {j.error_message || j.warnings.join(" | ") || "OK"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Users Management */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <Users className="h-4 w-4 text-[#2563EB]" />
          <h2 className="font-bold text-[#142B4A] dark:text-white">
            {language === "ar" ? "إدارة المستخدمين" : "User Management"}
          </h2>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-start text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-3 text-start">Name</th>
                <th className="px-4 py-3 text-start">Email</th>
                <th className="px-4 py-3 text-start">Role</th>
                <th className="px-4 py-3 text-start">Questions</th>
                <th className="px-4 py-3 text-start">Status</th>
                <th className="px-4 py-3 text-start">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold">{u.full_name}</td>
                  <td className="px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3">
                    <Badge variant={u.role === "admin" ? "info" : "neutral"}>{u.role}</Badge>
                  </td>
                  <td className="px-4 py-3">{u.questions_count}</td>
                  <td className="px-4 py-3">
                    <Badge variant={u.is_active ? "success" : "danger"}>
                      {u.is_active ? "Active" : "Disabled"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => updateUserMutation.mutate({ id: u.id, is_active: !u.is_active })}
                    >
                      {u.is_active ? "Disable" : "Enable"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* AI Request Monitoring */}
      <Card>
        <CardHeader>
          <h2 className="font-bold text-[#142B4A] dark:text-white">
            {language === "ar" ? "مراقبة طلبات الذكاء الاصطناعي" : "Recent AI Request Logs"}
          </h2>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-start text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-3 text-start">Endpoint</th>
                <th className="px-4 py-3 text-start">Status</th>
                <th className="px-4 py-3 text-start">Score</th>
                <th className="px-4 py-3 text-start">Latency</th>
                <th className="px-4 py-3 text-start">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono">{r.endpoint}</td>
                  <td className="px-4 py-3">
                    <Badge variant={r.status === "active" ? "success" : r.status === "error" ? "danger" : "warning"}>
                      {r.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{r.score != null ? r.score.toFixed(3) : "-"}</td>
                  <td className="px-4 py-3">{r.latency_ms} ms</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(r.created_at, language)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
