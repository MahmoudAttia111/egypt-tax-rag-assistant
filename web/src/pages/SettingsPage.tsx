import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { usersApi } from "@/services/api";
import { extractApiError } from "@/services/apiClient";
import type { Language, ThemeMode } from "@/types/api";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export function SettingsPage() {
  const { user, setUserDirect, logout } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [profession, setProfession] = useState(user?.profession || "");
  const [notificationsEnabled, setNotificationsEnabled] = useState(user?.notifications_enabled ?? true);
  const [emailUpdatesEnabled, setEmailUpdatesEnabled] = useState(user?.email_updates_enabled ?? true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const updated = await usersApi.updateProfile({ full_name: fullName, profession });
      setUserDirect(updated);
      setStatusMsg(language === "ar" ? "تم تحديث الملف الشخصي بنجاح." : "Profile updated successfully.");
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = async (nextLang: Language, nextTheme: ThemeMode, nextNotif: boolean, nextEmail: boolean) => {
    setLanguage(nextLang);
    setTheme(nextTheme);
    setNotificationsEnabled(nextNotif);
    setEmailUpdatesEnabled(nextEmail);
    try {
      const updated = await usersApi.updatePreferences({
        language: nextLang,
        theme: nextTheme,
        notifications_enabled: nextNotif,
        email_updates_enabled: nextEmail,
      });
      setUserDirect(updated);
      setStatusMsg(language === "ar" ? "تم حفظ التفضيلات." : "Preferences saved.");
    } catch (err) {
      setErrorMsg(extractApiError(err));
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await usersApi.changePassword({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setStatusMsg(language === "ar" ? "تم تغيير كلمة المرور." : "Password changed successfully.");
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      language === "ar"
        ? "هل أنت متأكد من حذف حسابك نهائياً؟ لا يمكن التراجع عن هذا الإجراء."
        : "Are you sure you want to permanently delete your account?"
    );
    if (!confirmed) return;
    await usersApi.deleteAccount();
    logout();
    navigate("/");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B4A] dark:text-white">
          {language === "ar" ? "إعدادات الحساب" : "Account & Preferences"}
        </h1>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Personal Info */}
      <Card>
        <CardHeader>
          <h2 className="font-bold text-[#142B4A] dark:text-white">
            {language === "ar" ? "المعلومات الشخصية" : "Personal Information"}
          </h2>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold">{language === "ar" ? "البريد الإلكتروني" : "Email"}</label>
              <Input value={user?.email || ""} disabled />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{language === "ar" ? "الاسم الكامل" : "Full Name"}</label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{language === "ar" ? "الصفة المهنية" : "Profession"}</label>
              <Input value={profession} onChange={(e) => setProfession(e.target.value)} />
            </div>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{language === "ar" ? "حفظ المعلومات" : "Save Profile"}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Language, Theme & Notifications */}
      <Card>
        <CardHeader>
          <h2 className="font-bold text-[#142B4A] dark:text-white">
            {language === "ar" ? "اللغة والمظهر والإشعارات" : "Language, Theme & Notifications"}
          </h2>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{language === "ar" ? "اللغة" : "Language"}</label>
              <select
                value={language}
                onChange={(e) =>
                  handleSavePreferences(e.target.value as Language, theme, notificationsEnabled, emailUpdatesEnabled)
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{language === "ar" ? "المظهر" : "Theme"}</label>
              <select
                value={theme}
                onChange={(e) =>
                  handleSavePreferences(language, e.target.value as ThemeMode, notificationsEnabled, emailUpdatesEnabled)
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="light">{language === "ar" ? "فاتح" : "Light"}</option>
                <option value="dark">{language === "ar" ? "داكن" : "Dark"}</option>
                <option value="system">{language === "ar" ? "تلقائي (النظام)" : "System"}</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
            <span>{language === "ar" ? "تفعيل تنبيهات مواعيد السريان" : "Enable effective-date deadline notifications"}</span>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) =>
                handleSavePreferences(language, theme, e.target.checked, emailUpdatesEnabled)
              }
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
            <span>{language === "ar" ? "استلام ملخصات التحديثات التشريعية" : "Receive legislative update digests"}</span>
            <input
              type="checkbox"
              checked={emailUpdatesEnabled}
              onChange={(e) =>
                handleSavePreferences(language, theme, notificationsEnabled, e.target.checked)
              }
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <h2 className="font-bold text-[#142B4A] dark:text-white">
            {language === "ar" ? "الأمان وكلمة المرور" : "Security & Password"}
          </h2>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <Input
              type="password"
              required
              placeholder={language === "ar" ? "كلمة المرور الحالية" : "Current password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              type="password"
              required
              minLength={8}
              placeholder={language === "ar" ? "كلمة المرور الجديدة" : "New password (min 8 chars)"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button type="submit" variant="outline" disabled={saving}>
              {language === "ar" ? "تغيير كلمة المرور" : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-rose-200 dark:border-rose-900/60">
        <CardContent className="flex items-center justify-between p-5">
          <div>
            <h3 className="font-bold text-rose-700 dark:text-rose-400">
              {language === "ar" ? "حذف الحساب" : "Delete Account"}
            </h3>
            <p className="text-xs text-slate-500">
              {language === "ar" ? "حذف حسابك وجميع محادثاتك نهائياً." : "Permanently remove your account and history."}
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={handleDeleteAccount}>
            {language === "ar" ? "حذف الحساب" : "Delete"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
