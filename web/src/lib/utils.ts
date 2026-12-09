import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Language } from "@/types/api";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ARABIC_RE = /[؀-ۿ]/;

export function isArabicText(text?: string | null): boolean {
  return Boolean(text && ARABIC_RE.test(text));
}

export function formatDate(value?: string | null, language: Language = "ar"): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(language === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const STATUS_LABELS: Record<string, { ar: string; en: string }> = {
  active: { ar: "سارية", en: "Active" },
  expired: { ar: "منتهية", en: "Expired" },
  expired_only: { ar: "منتهية", en: "Expired" },
  not_yet: { ar: "قادمة", en: "Upcoming" },
  upcoming_only: { ar: "قادمة", en: "Upcoming" },
  no_match: { ar: "لا توجد مادة مطابقة", en: "No match" },
  low_confidence: { ar: "أدلة غير كافية", en: "Insufficient evidence" },
  unknown: { ar: "غير محدد", en: "Unknown" },
};

export function getStatusLabel(status?: string | null, language: Language = "ar"): string {
  const entry = STATUS_LABELS[status || "unknown"] ?? STATUS_LABELS.unknown;
  return entry[language];
}
