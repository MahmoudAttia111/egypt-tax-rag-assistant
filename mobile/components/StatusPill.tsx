import { StyleSheet, Text, View } from "react-native";
import { palette } from "@/constants/theme";
import type { Language } from "@/types/api";

export function StatusPill({
  status,
  language,
}: {
  status?: string | null;
  language: Language;
}) {
  let bg: string = palette.light.surfaceMuted;
  let fg: string = palette.light.textMuted;
  let label = language === "ar" ? "غير محدد" : "Unknown";

  if (status === "active") {
    bg = palette.status.activeBg;
    fg = palette.status.activeText;
    label = language === "ar" ? "ساري" : "Active";
  } else if (status === "expired" || status === "expired_only") {
    bg = palette.status.expiredBg;
    fg = palette.status.expiredText;
    label = language === "ar" ? "منتهي" : "Expired";
  } else if (status === "not_yet" || status === "upcoming_only") {
    bg = palette.status.upcomingBg;
    fg = palette.status.upcomingText;
    label = language === "ar" ? "قادم" : "Upcoming";
  }

  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 11,
    fontWeight: "700",
  },
});
