import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Scale } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { authApi } from "@/services/api";
import { extractApiError } from "@/services/apiClient";
import { PublicNavbar } from "@/layouts/PublicNavbar";

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1322]">
      <PublicNavbar />
      <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:py-16">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#142B4A] to-[#2563EB] text-white shadow">
            <Scale className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#142B4A] dark:text-white">{title}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <Card>
          <CardContent className="p-6">{children}</CardContent>
        </Card>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { language } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={language === "ar" ? "تسجيل الدخول إلى Taxora AI" : "Sign in to Taxora AI"}
      subtitle={language === "ar" ? "مرحباً بعودتك إلى مساعدك الضريبي الذكي" : "Welcome back to your tax intelligence workspace"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}
        <div>
          <label className="mb-1.5 block text-xs font-semibold">{language === "ar" ? "البريد الإلكتروني" : "Email"}</label>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.eg" />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold">{language === "ar" ? "كلمة المرور" : "Password"}</label>
            <Link to="/forgot-password" className="text-xs text-[#2563EB] hover:underline">
              {language === "ar" ? "نسيت كلمة المرور؟" : "Forgot password?"}
            </Link>
          </div>
          <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{language === "ar" ? "دخول" : "Sign In"}</span>
        </Button>
        <p className="text-center text-xs text-slate-500">
          {language === "ar" ? "ليس لديك حساب؟ " : "Don't have an account? "}
          <Link to="/signup" className="font-semibold text-[#2563EB] hover:underline">
            {language === "ar" ? "إنشاء حساب جديد" : "Create one"}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function SignUpPage() {
  const { language } = useLanguage();
  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [profession, setProfession] = useState("accountant");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({ full_name: fullName, email, password, profession, language });
      navigate("/dashboard");
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={language === "ar" ? "إنشاء حساب جديد" : "Create your Taxora AI account"}
      subtitle={language === "ar" ? "ابدأ رحلتك مع القوانين الضريبية المصرية" : "Start researching Egyptian tax legislation with AI"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}
        <div>
          <label className="mb-1.5 block text-xs font-semibold">{language === "ar" ? "الاسم الكامل" : "Full Name"}</label>
          <Input required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">{language === "ar" ? "البريد الإلكتروني" : "Email"}</label>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">{language === "ar" ? "الصفة المهنية" : "Profession"}</label>
          <select
            value={profession}
            onChange={(e) => setProfession(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="accountant">{language === "ar" ? "محاسب قانوني" : "Accountant"}</option>
            <option value="tax_consultant">{language === "ar" ? "مستشار ضريبي" : "Tax Consultant"}</option>
            <option value="business_owner">{language === "ar" ? "صاحب عمل / شركة" : "Business Owner"}</option>
            <option value="entrepreneur">{language === "ar" ? "رائد أعمال" : "Entrepreneur"}</option>
            <option value="individual">{language === "ar" ? "ممول فردي" : "Individual"}</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">{language === "ar" ? "كلمة المرور (8 أحرف على الأقل)" : "Password (min 8 chars)"}</label>
          <Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{language === "ar" ? "إنشاء الحساب" : "Create Account"}</span>
        </Button>
        <p className="text-center text-xs text-slate-500">
          {language === "ar" ? "لديك حساب بالفعل؟ " : "Already have an account? "}
          <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
            {language === "ar" ? "تسجيل الدخول" : "Sign In"}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { language } = useLanguage();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email);
      setMessage(res.message);
      setPreviewToken(res.reset_token_preview || null);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={language === "ar" ? "استعادة كلمة المرور" : "Forgot Password"}
      subtitle={language === "ar" ? "أدخل بريدك الإلكتروني لإصدار رمز إعادة التعيين" : "Enter your email to generate a password reset token"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
        {message && (
          <div className="space-y-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            <p>{message}</p>
            {previewToken && (
              <Link
                to={`/reset-password?token=${encodeURIComponent(previewToken)}`}
                className="inline-block font-bold text-[#2563EB] underline"
              >
                {language === "ar" ? "المتابعة لإعادة تعيين كلمة المرور" : "Proceed to Reset Password"}
              </Link>
            )}
          </div>
        )}
        <div>
          <label className="mb-1.5 block text-xs font-semibold">{language === "ar" ? "البريد الإلكتروني" : "Email"}</label>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{language === "ar" ? "إرسال التعليمات" : "Send Reset Instructions"}</span>
        </Button>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { language } = useLanguage();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await authApi.resetPassword({ token, new_password: newPassword });
      navigate("/login");
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={language === "ar" ? "تعيين كلمة مرور جديدة" : "Reset Password"}
      subtitle={language === "ar" ? "أدخل رمز الاستعادة وكلمة المرور الجديدة" : "Enter your reset token and new password"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
        <div>
          <label className="mb-1.5 block text-xs font-semibold">{language === "ar" ? "رمز الاستعادة" : "Reset Token"}</label>
          <Input required value={token} onChange={(e) => setToken(e.target.value)} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">{language === "ar" ? "كلمة المرور الجديدة" : "New Password"}</label>
          <Input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{language === "ar" ? "تحديث كلمة المرور" : "Update Password"}</span>
        </Button>
      </form>
    </AuthShell>
  );
}
