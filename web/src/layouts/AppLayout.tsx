import { Suspense, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Bookmark,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  Scale,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export function AppLayout() {
  const { user, logout } = useAuth();
  const { language, toggleLanguage } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: "/dashboard", icon: LayoutDashboard, label: t(language, "dashboard") },
    { to: "/assistant", icon: MessageSquareText, label: t(language, "aiAssistant") },
    { to: "/laws", icon: BookOpen, label: t(language, "taxLaws") },
    { to: "/saved", icon: Bookmark, label: t(language, "savedItems") },
    { to: "/settings", icon: Settings, label: t(language, "settings") },
  ];

  if (user?.role === "admin") {
    navItems.push({ to: "/admin", icon: ShieldCheck, label: t(language, "adminPanel") });
  }

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <NavLink to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#142B4A] to-[#2563EB] text-white shadow-sm">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold text-[#142B4A] dark:text-white">
                Taxora <span className="text-[#14B8A6]">AI</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {language === "ar" ? "الضرائب المصرية" : "Egypt Tax Intelligence"}
              </div>
            </div>
          </NavLink>
          <button
            type="button"
            className="rounded-lg p-1 text-slate-500 lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                    isActive
                      ? "bg-[#142B4A] text-white shadow-sm dark:bg-[#2563EB]"
                      : "text-slate-600 hover:bg-slate-100 hover:text-[#142B4A] dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white"
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/70">
          <div className="truncate text-sm font-semibold text-[#1E293B] dark:text-white">
            {user?.full_name}
          </div>
          <div className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</div>
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/30"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" />
          <span>{t(language, "logout")}</span>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-[#0B1322]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-e border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111C30] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 bg-white shadow-xl dark:bg-[#111C30]">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/85 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-[#111C30]/85 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 lg:hidden dark:border-slate-700 dark:text-slate-300"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t(language, "tagline")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={toggleLanguage}>
              <Globe className="h-4 w-4" />
              <span>{language === "ar" ? "English" : "العربية"}</span>
            </Button>
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent" /></div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
