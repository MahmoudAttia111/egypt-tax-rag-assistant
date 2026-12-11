import type { Language } from "@/types/api";

const translations = {
  tagline: {
    en: "Your Intelligent Guide to Egyptian Tax Laws",
    ar: "مساعدك الذكي لفهم القوانين الضريبية المصرية",
  },
  heroHeadline: {
    en: "Understand Egyptian Tax Laws. Make Smarter Decisions.",
    ar: "افهم القوانين الضريبية المصرية واتخذ قرارات أكثر ذكاءً.",
  },
  heroSub: {
    en: "Ask questions in Arabic or English and get answers grounded in official Egyptian tax legislation, with article citations and effective dates.",
    ar: "اسأل بالعربية أو الإنجليزية واحصل على إجابات مستندة إلى التشريعات الضريبية المصرية الرسمية، مع ذكر المواد وتواريخ السريان.",
  },
  getStarted: { en: "Get Started", ar: "ابدأ الآن" },
  tryAssistant: { en: "Try the Assistant", ar: "جرّب المساعد" },
  signIn: { en: "Sign In", ar: "تسجيل الدخول" },
  signUp: { en: "Sign Up", ar: "إنشاء حساب" },
  logout: { en: "Log out", ar: "تسجيل الخروج" },
  featuresTitle: { en: "Built for tax professionals", ar: "مصمم لمحترفي الضرائب" },
  supportedLawsTitle: { en: "Supported Egyptian Tax Legislation", ar: "التشريعات الضريبية المصرية المدعومة" },
  howItWorksTitle: { en: "How it works", ar: "كيف يعمل" },
  benefitsTitle: { en: "Benefits for accountants and business owners", ar: "المزايا للمحاسبين وأصحاب الأعمال" },
  faqTitle: { en: "Frequently Asked Questions", ar: "الأسئلة الشائعة" },
  dashboard: { en: "Dashboard", ar: "لوحة التحكم" },
  aiAssistant: { en: "AI Assistant", ar: "المساعد الذكي" },
  taxLaws: { en: "Tax Laws", ar: "القوانين الضريبية" },
  exploreLaws: { en: "Explore Laws", ar: "تصفح القوانين" },
  savedItems: { en: "Saved Items", ar: "المحفوظات" },
  settings: { en: "Settings", ar: "الإعدادات" },
  adminPanel: { en: "Admin Panel", ar: "لوحة الإدارة" },
  newConversation: { en: "New Conversation", ar: "محادثة جديدة" },
  askPlaceholder: {
    en: "Ask about Egyptian tax rates, incentives, deadlines...",
    ar: "اسأل عن نسب الضرائب المصرية، الحوافز، المواعيد...",
  },
  send: { en: "Send", ar: "إرسال" },
  retry: { en: "Retry", ar: "إعادة المحاولة" },
  copy: { en: "Copy", ar: "نسخ" },
  copied: { en: "Copied", ar: "تم النسخ" },
  save: { en: "Save", ar: "حفظ" },
  saved: { en: "Saved", ar: "محفوظ" },
  bookmark: { en: "Bookmark", ar: "إضافة للمفضلة" },
  bookmarked: { en: "Bookmarked", ar: "في المفضلة" },
  helpful: { en: "Helpful", ar: "مفيدة" },
  notHelpful: { en: "Not helpful", ar: "غير مفيدة" },
  aiExplanation: { en: "AI-generated explanation", ar: "شرح مولَّد بالذكاء الاصطناعي" },
  officialCitations: { en: "Official legal references", ar: "المراجع القانونية الرسمية" },
  effectiveFrom: { en: "Effective from", ar: "سارية من" },
  effectiveTo: { en: "Effective to", ar: "سارية حتى" },
  disclaimerShort: {
    en: "Informational only — does not replace professional tax advice.",
    ar: "للمعلومات فقط — لا تغني عن استشارة ضريبية متخصصة.",
  },
  searchLawsPlaceholder: {
    en: "Search by keyword, law number or article...",
    ar: "ابحث بكلمة أو رقم قانون أو مادة...",
  },
  allStatuses: { en: "All statuses", ar: "كل الحالات" },
  allTypes: { en: "All types", ar: "كل الأنواع" },
  allYears: { en: "All years", ar: "كل السنوات" },
  attachImage: { en: "Attach image", ar: "إرفاق صورة" },
  recordVoice: { en: "Record voice", ar: "تسجيل صوتي" },
  stopRecording: { en: "Stop recording", ar: "إيقاف التسجيل" },
  transcribing: { en: "Transcribing...", ar: "جاري تحويل الصوت لنص..." },
  attachDocument: { en: "Upload document", ar: "رفع مستند" },
  readingDocument: { en: "Reading document...", ar: "جاري قراءة المستند..." },
  extractedFromDocument: { en: "Text read from document", ar: "النص المستخرج من المستند" },
  readingImage: { en: "Reading image...", ar: "جاري قراءة الصورة..." },
  removeAttachment: { en: "Remove attachment", ar: "إزالة المرفق" },
  extractedFromImage: { en: "Text read from image", ar: "النص المستخرج من الصورة" },
  transcribedFromVoice: { en: "Voice transcript", ar: "نص التسجيل الصوتي" },
} as const;

export type TranslationKey = keyof typeof translations;

export function t(language: Language, key: TranslationKey): string {
  return translations[key][language];
}
