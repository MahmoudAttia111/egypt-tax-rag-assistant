import { CheckCircle2, Clock, AlertTriangle, HelpCircle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { getStatusLabel } from "@/lib/utils";
import type { ArticleStatus } from "@/types/api";

export function StatusBadge({ status }: { status?: ArticleStatus | string | null }) {
  const { language } = useLanguage();
  const label = getStatusLabel(status, language);

  if (status === "active") {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3" />
        {label}
      </Badge>
    );
  }
  if (status === "expired" || status === "expired_only") {
    return (
      <Badge variant="danger">
        <AlertTriangle className="h-3 w-3" />
        {language === "ar" ? "منتهي الصلاحية" : "Expired"}
      </Badge>
    );
  }
  if (status === "not_yet" || status === "upcoming_only") {
    return (
      <Badge variant="info">
        <Clock className="h-3 w-3" />
        {language === "ar" ? "قادم" : "Upcoming"}
      </Badge>
    );
  }
  return (
    <Badge variant="neutral">
      <HelpCircle className="h-3 w-3" />
      {label}
    </Badge>
  );
}
