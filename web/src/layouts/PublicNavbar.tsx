import { Link } from "react-router-dom";
import { Scale, Moon, Sun, Globe, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { t } from "@/lib/i18n";

export function PublicNavbar() {
  const { language, isRtl, toggleLanguage } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1322]/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#142B4A] to-[#2563EB] text-white shadow-sm">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-[#142B4A] dark:text-white">
              Taxora <span className="text-[#14B8A6]">AI</span>
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
          <a href="#features" className="hover:text-[#142B4A] dark:hover:text-white">
            {language === "ar" ? "المميزات" : "Features"}
          </a>
          <a href="#laws" className="hover:text-[#142B4A] dark:hover:text-white">
            {language === "ar" ? "القوانين المدعومة" : "Legislation"}
          </a>
          <a href="#how-it-works" className="hover:text-[#142B4A] dark:hover:text-white">
            {language === "ar" ? "كيف يعمل" : "How it Works"}
          </a>
          <a href="#faq" className="hover:text-[#142B4A] dark:hover:text-white">
            {language === "ar" ? "الأسئلة الشائعة" : "FAQ"}
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleLanguage}
            aria-label="Toggle language"
            className="gap-1.5"
          >
            <Globe className="h-4 w-4" />
            <span>{language === "ar" ? "EN" : "عربي"}</span>
          </Button>
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
            {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          {isAuthenticated ? (
            <Link to="/dashboard">
              <Button variant="secondary" size="sm">
                <span>{t(language, "dashboard")}</span>
                <ArrowIcon className="h-4 w-4" />
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/login" className="hidden sm:inline-flex">
                <Button variant="ghost" size="sm">
                  {t(language, "signIn")}
                </Button>
              </Link>
              <Link to="/signup">
                <Button variant="primary" size="sm">
                  {t(language, "getStarted")}
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
