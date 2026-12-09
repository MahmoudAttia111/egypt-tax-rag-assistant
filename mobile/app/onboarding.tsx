import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "@/contexts/AppContext";
import { palette } from "@/constants/theme";

export default function OnboardingScreen() {
  const { language, setLanguage, completeOnboarding, colors } = useApp();
  const router = useRouter();
  const [step, setStep] = useState(0);

  const slides =
    language === "ar"
      ? [
          {
            icon: "scale-outline" as const,
            title: "افهم القوانين الضريبية المصرية",
            desc: "إجابات دقيقة مبنية حصراً على مواد القوانين الرسمية رقم 5/2025 و 6/2025.",
          },
          {
            icon: "calendar-outline" as const,
            title: "تحقق تلقائي من تواريخ السريان",
            desc: "تعرف فوراً على المواد السارية والمنتهية والمواد التي لم يبدأ العمل بها بعد.",
          },
          {
            icon: "bookmark-outline" as const,
            title: "احفظ مراجعك حتى بدون إنترنت",
            desc: "وصول سريع للمواد والإجابات المحفوظة في أي وقت ومن أي مكان.",
          },
        ]
      : [
          {
            icon: "scale-outline" as const,
            title: "Egyptian Tax Intelligence",
            desc: "Get answers strictly grounded in official Egyptian tax laws 5/2025 and 6/2025.",
          },
          {
            icon: "calendar-outline" as const,
            title: "Effective-Date Awareness",
            desc: "Automatically distinguish Active, Expired, and Upcoming statutory provisions.",
          },
          {
            icon: "bookmark-outline" as const,
            title: "Offline Saved References",
            desc: "Bookmark legal articles and save AI explanations for quick offline review.",
          },
        ];

  const handleFinish = async () => {
    await completeOnboarding();
    router.replace("/(auth)/login");
  };

  const current = slides[step];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.topRow}>
        <TouchableOpacity
          onPress={() => setLanguage(language === "ar" ? "en" : "ar")}
          style={[styles.langBtn, { borderColor: colors.border }]}
        >
          <Text style={{ color: palette.secondary, fontWeight: "700", fontSize: 13 }}>
            {language === "ar" ? "English" : "العربية"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleFinish}>
          <Text style={{ color: colors.textMuted, fontSize: 14 }}>
            {language === "ar" ? "تخطي" : "Skip"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.center}>
        <View style={styles.iconCircle}>
          <Ionicons name={current.icon} size={46} color={palette.secondary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{current.title}</Text>
        <Text style={[styles.desc, { color: colors.textMuted }]}>{current.desc}</Text>

        <View style={styles.dots}>
          {slides.map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                { backgroundColor: idx === step ? palette.secondary : colors.border, width: idx === step ? 24 : 8 },
              ]}
            />
          ))}
        </View>
      </View>

      <TouchableOpacity
        style={styles.cta}
        onPress={() => {
          if (step < slides.length - 1) setStep((s) => s + 1);
          else handleFinish();
        }}
      >
        <Text style={styles.ctaText}>
          {step < slides.length - 1
            ? language === "ar"
              ? "التالي"
              : "Next"
            : language === "ar"
            ? "ابدأ الآن"
            : "Get Started"}
        </Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: "space-between" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  langBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  center: { alignItems: "center", paddingHorizontal: 12 },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 32,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  title: { fontSize: 22, fontWeight: "800", textAlign: "center", marginBottom: 12 },
  desc: { fontSize: 15, textAlign: "center", lineHeight: 24 },
  dots: { flexDirection: "row", gap: 6, marginTop: 28 },
  dot: { height: 8, borderRadius: 4 },
  cta: {
    backgroundColor: palette.primary,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
  },
  ctaText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});
