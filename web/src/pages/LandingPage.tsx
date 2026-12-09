import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { PublicNavbar } from "@/layouts/PublicNavbar";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { lawsApi } from "@/services/api";
import { t } from "@/lib/i18n";

export function LandingPage() {
  const { language, isRtl } = useLanguage();
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const { data: laws } = useQuery({
    queryKey: ["public-laws"],
    queryFn: lawsApi.listLaws,
    retry: 1,
    staleTime: 60_000,
  });

  const features =
    language === "ar"
      ? [
          {
            icon: FileCheck2,
            title: "إجابات موثقة بالمواد القانونية",
            desc: "كل إجابة مرتبطة بأرقام القوانين والمواد الرسمية دون اختلاق أو تخمين.",
          },
          {
            icon: CalendarClock,
            title: "فلترة تلقائية لتواريخ السريان",
            desc: "يميز النظام بين المواد السارية والمنتهية والتي لم يبدأ العمل بها بعد.",
          },
          {
            icon: BookOpen,
            title: "متصفح ذكي للتشريعات الضريبية",
            desc: "ابحث في النصوص الأصلية للقوانين المصرية حسب السنة أو الرقم أو الحالة.",
          },
          {
            icon: ShieldCheck,
            title: "دقة عالية ورفض التضليل",
            desc: "عند عدم توفر نص قانوني كافٍ، يصرح النظام بذلك بوضوح تام.",
          },
        ]
      : [
          {
            icon: FileCheck2,
            title: "Grounded Legal Citations",
            desc: "Every AI explanation is strictly anchored to verified Egyptian tax law numbers and articles.",
          },
          {
            icon: CalendarClock,
            title: "Effective-Date Intelligence",
            desc: "Automatically distinguishes Active, Expired, and Upcoming provisions based on statutory deadlines.",
          },
          {
            icon: BookOpen,
            title: "Structured Legislation Explorer",
            desc: "Search original Arabic legal text across indexed laws by year, article, or applicability.",
          },
          {
            icon: ShieldCheck,
            title: "Zero-Hallucination Safeguards",
            desc: "When legal evidence is insufficient or expired, Taxora AI tells you explicitly instead of guessing.",
          },
        ];

  const steps =
    language === "ar"
      ? [
          { num: "01", title: "اكتب سؤالك بالعربية أو الإنجليزية", desc: "اسأل عن الضريبة المستحقة، المهل، أو شروط التسوية." },
          { num: "02", title: "استرجاع دلالي وفحص السريان", desc: "يقوم محرك RAG بفحص المواد القانونية وتاريخ سريانها الفعلي." },
          { num: "03", title: "إجابة منظمة مع المراجع", desc: "احصل على شرح واضح منفصل عن النص القانوني الرسمي والمواعيد." },
        ]
      : [
          { num: "01", title: "Ask in Arabic or English", desc: "Inquire about tax rates, filing obligations, exemptions, or dispute settlements." },
          { num: "02", title: "Semantic Retrieval & Date Filtering", desc: "Our RAG engine matches articles and checks effective_from / effective_to dates." },
          { num: "03", title: "Structured Answer with Citations", desc: "Review AI explanations separated clearly from official Egyptian legal text." },
        ];

  const personas =
    language === "ar"
      ? [
          { icon: Scale, title: "المستشارون الضريبيون", desc: "تحقق سريع من المهل القانونية والمواد السارية قبل تقديم الطلبات." },
          { icon: Users, title: "المحاسبون القانونيون", desc: "تنظيم المواد المرجعية وحفظ الإجابات المهمة لملفات العملاء." },
          { icon: Building2, title: "أصحاب الأعمال والشركات", desc: "فهم تيسيرات المشروعات حتى ٢٠ مليون جنيه وأسعار الضريبة المبسطة." },
        ]
      : [
          { icon: Scale, title: "Tax Consultants", desc: "Verify effective deadlines and statutory prerequisites in seconds." },
          { icon: Users, title: "Accountants & Auditors", desc: "Bookmark key articles and organize saved legal interpretations by folder." },
          { icon: Building2, title: "Business Owners & SMEs", desc: "Navigate simplified tax tiers, incentives, and compliance rules confidently." },
        ];

  const faqs =
    language === "ar"
      ? [
          {
            q: "ما هي القوانين المصرية المتاحة حالياً في المنصة؟",
            a: "تضم المنصة القوانين المفهرسة في قاعدة المعرفة الرسمية، بما في ذلك قانون 5 لسنة 2025 (تسوية أوضاع الممولين) وقانون 6 لسنة 2025 (حوافز وتيسيرات المشروعات حتى 20 مليون جنيه).",
          },
          {
            q: "هل يغني Taxora AI عن استشارة المحاسب القانوني؟",
            a: "لا، الإجابات معلوماتية وتستند إلى نصوص القوانين المتاحة لمساعدتك على الفهم والبحث السريع، ولا تُعد استشارة ضريبية أو قانونية ملزمة.",
          },
          {
            q: "كيف يتعامل النظام مع المواد ذات المهل الزمنية المنتهية؟",
            a: "يفحص النظام تاريخ اليوم مقارنة بتواريخ effective_from و effective_to، وينبهك صراحةً إذا كانت المهلة منتهية أو لم تبدأ بعد.",
          },
        ]
      : [
          {
            q: "Which Egyptian tax laws are currently indexed?",
            a: "Taxora AI serves directly from the repository's indexed Egyptian legislation, including Law 5/2025 (taxpayer dispute settlement) and Law 6/2025 (tax incentives for projects up to EGP 20M turnover).",
          },
          {
            q: "Does Taxora AI replace a certified tax advisor?",
            a: "No. All responses are informational and grounded in indexed statutes to accelerate research; they do not substitute formal professional tax or legal advice.",
          },
          {
            q: "How does effective-date filtering work?",
            a: "Each article carries effective_from and effective_to metadata. The RAG engine evaluates active, expired, and upcoming provisions automatically.",
          },
        ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] dark:bg-[#0B1322] dark:text-[#F1F5F9]">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-white via-[#F8FAFC] to-[#EEF3F9] py-16 dark:border-slate-800 dark:from-[#0B1322] dark:via-[#0F1A2E] dark:to-[#111C30] sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-6">
            <Badge variant="info" className="px-3 py-1 text-xs">
              <Sparkles className="h-3.5 w-3.5 text-[#14B8A6]" />
              <span>{t(language, "tagline")}</span>
            </Badge>

            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[#142B4A] dark:text-white sm:text-5xl">
              {t(language, "heroHeadline")}
            </h1>

            <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              {t(language, "heroSub")}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/signup">
                <Button variant="primary" size="lg">
                  <span>{t(language, "getStarted")}</span>
                  <ArrowIcon className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/assistant">
                <Button variant="outline" size="lg">
                  {t(language, "tryAssistant")}
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#14B8A6]" />
                {language === "ar" ? "نصوص قانونية رسمية 100%" : "100% Grounded Official Texts"}
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#14B8A6]" />
                {language === "ar" ? "كشف حالة السريان تلقائياً" : "Effective-Date Aware"}
              </span>
            </div>
          </div>

          {/* Interactive AI Preview Card */}
          <div className="lg:col-span-6">
            <Card className="overflow-hidden border-slate-200/90 shadow-xl dark:border-slate-700/80">
              <div className="flex items-center justify-between bg-[#142B4A] px-5 py-3.5 text-white">
                <div className="flex items-center gap-2">
                  <Scale className="h-4 w-4 text-[#14B8A6]" />
                  <span className="text-sm font-semibold">Taxora AI Assistant</span>
                </div>
                <Badge variant="success" className="border-0 bg-[#14B8A6]/20 text-[#5EEAD4]">
                  {language === "ar" ? "متصل بمحرك RAG" : "RAG Connected"}
                </Badge>
              </div>
              <CardContent className="space-y-4 bg-slate-50/70 p-5 dark:bg-[#0D1627]">
                <div className="flex justify-end">
                  <div
                    dir="rtl"
                    className="max-w-[85%] rounded-2xl rounded-te-sm bg-[#2563EB] px-4 py-2.5 text-sm text-white shadow-sm"
                  >
                    مشروعي حجم أعماله السنوي 3 مليون جنيه، نسبة الضريبة كام وفقاً لقانون 6/2025؟
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-[#111C30]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#2563EB]">
                      {t(language, "aiExplanation")}
                    </span>
                    <Badge variant="success">{language === "ar" ? "ساري" : "Active"}</Badge>
                  </div>
                  <p dir="rtl" className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    وفقاً للمادة (10) من قانون رقم 6 لسنة 2025، تبلغ نسبة الضريبة المستحقة{" "}
                    <strong>1%</strong> من حجم الأعمال للمشروعات التي يبلغ حجم أعمالها السنوي ثلاثة
                    ملايين جنيه ويقل عن عشرة ملايين جنيه.
                  </p>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/60">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#142B4A] dark:text-blue-300">
                        6/2025 — مادة 10
                      </span>
                      <span className="text-slate-500">
                        {language === "ar" ? "ساري من 2025-03-01" : "Effective from 2025-03-01"}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Main Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold text-[#142B4A] dark:text-white sm:text-3xl">
            {t(language, "featuresTitle")}
          </h2>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="hover:shadow-md">
                <CardContent className="space-y-3 p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2563EB]/10 text-[#2563EB] dark:bg-[#2563EB]/20">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#142B4A] dark:text-white">{f.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{f.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Supported Egyptian Tax Legislation (from real backend!) */}
      <section id="laws" className="border-y border-slate-200/70 bg-white py-16 dark:border-slate-800 dark:bg-[#111C30]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-bold text-[#142B4A] dark:text-white sm:text-3xl">
                {t(language, "supportedLawsTitle")}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {language === "ar"
                  ? "بيانات حية محملة مباشرة من قاعدة التشريعات"
                  : "Live indexed Egyptian tax legislation from the backend knowledge base"}
              </p>
            </div>
            <Link to="/laws">
              <Button variant="outline">
                <span>{t(language, "exploreLaws")}</span>
                <ArrowIcon className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {(laws && laws.length > 0
              ? laws
              : [
                  {
                    law_id: "law-5-2025",
                    number: "5/2025",
                    title: "قانون رقم 5 لسنة 2025 في شأن تسوية أوضاع بعض الممولين والمكلفين",
                    articles_count: 11,
                    active_count: 5,
                    expired_count: 6,
                    effective_from: "2025-02-13",
                  },
                  {
                    law_id: "law-6-2025",
                    number: "6/2025",
                    title:
                      "قانون رقم 6 لسنة 2025 بشأن بعض الحوافز والتيسيرات الضريبية للمشروعات التي لا يتجاوز حجم أعمالها السنوي عشرين مليون جنيه",
                    articles_count: 16,
                    active_count: 16,
                    expired_count: 0,
                    effective_from: "2025-03-01",
                  },
                ]
            ).map((law) => (
              <Card key={law.law_id} className="border-slate-200 dark:border-slate-700">
                <CardContent className="space-y-3 p-6">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="default">
                      {language === "ar" ? `قانون رقم ${law.number}` : `Law No. ${law.number}`}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      {law.articles_count} {language === "ar" ? "مادة" : "articles"}
                    </span>
                  </div>
                  <h3 dir="rtl" className="text-base font-bold leading-snug text-[#142B4A] dark:text-white">
                    {law.title}
                  </h3>
                  <div className="flex flex-wrap gap-2 pt-1 text-xs">
                    <Badge variant="success">
                      {law.active_count} {language === "ar" ? "سارية" : "Active"}
                    </Badge>
                    {law.expired_count > 0 && (
                      <Badge variant="danger">
                        {law.expired_count} {language === "ar" ? "منتهية المدة" : "Expired"}
                      </Badge>
                    )}
                    {law.effective_from && (
                      <Badge variant="neutral">
                        {language === "ar" ? `تاريخ العمل: ${law.effective_from}` : `Effective: ${law.effective_from}`}
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-bold text-[#142B4A] dark:text-white sm:text-3xl">
          {t(language, "howItWorksTitle")}
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {steps.map((s) => (
            <Card key={s.num}>
              <CardContent className="space-y-3 p-6">
                <span className="inline-block rounded-lg bg-[#14B8A6]/15 px-3 py-1 text-sm font-extrabold text-[#0D9488] dark:text-[#5EEAD4]">
                  {s.num}
                </span>
                <h3 className="text-lg font-bold text-[#142B4A] dark:text-white">{s.title}</h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{s.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Benefits */}
      <section className="bg-[#142B4A] py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">{t(language, "benefitsTitle")}</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {personas.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm"
                >
                  <Icon className="h-7 w-7 text-[#14B8A6]" />
                  <h3 className="mt-4 text-lg font-bold">{p.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-bold text-[#142B4A] dark:text-white sm:text-3xl">
          {t(language, "faqTitle")}
        </h2>
        <div className="mt-8 space-y-3">
          {faqs.map((item, idx) => (
            <Card key={item.q}>
              <button
                type="button"
                className="flex w-full items-center justify-between p-5 text-start font-semibold text-[#142B4A] dark:text-white"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`h-5 w-5 transition-transform ${openFaq === idx ? "rotate-180" : ""}`}
                />
              </button>
              {openFaq === idx && (
                <div className="border-t border-slate-100 px-5 pb-5 pt-3 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                  {item.a}
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>

      {/* CTA & Footer */}
      <footer className="border-t border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-[#111C30]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-6 rounded-2xl bg-gradient-to-r from-[#142B4A] to-[#2563EB] p-8 text-white sm:flex-row">
            <div>
              <h3 className="text-xl font-bold">
                {language === "ar" ? "جاهز لاستكشاف القوانين الضريبية بذكاء؟" : "Ready to research Egyptian tax law faster?"}
              </h3>
              <p className="mt-1 text-sm text-blue-100">{t(language, "disclaimerShort")}</p>
            </div>
            <Link to="/signup">
              <Button variant="teal" size="lg">
                {t(language, "getStarted")}
              </Button>
            </Link>
          </div>
          <div className="mt-8 flex flex-col items-center justify-between gap-4 text-xs text-slate-500 sm:flex-row">
            <span>© {new Date().getFullYear()} Taxora AI. {t(language, "tagline")}.</span>
            <div className="flex gap-4">
              <Link to="/login" className="hover:underline">{t(language, "signIn")}</Link>
              <Link to="/signup" className="hover:underline">{t(language, "signUp")}</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
