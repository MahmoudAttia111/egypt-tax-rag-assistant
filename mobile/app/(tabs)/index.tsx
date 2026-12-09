import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/contexts/AppContext";
import { mobileApi } from "@/services/api";
import { palette } from "@/constants/theme";
import { StatusPill } from "@/components/StatusPill";

export default function HomeDashboardScreen() {
  const { user, language, colors } = useApp();
  const router = useRouter();

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["mobile-dashboard"],
    queryFn: mobileApi.dashboard,
  });

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={palette.secondary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
    >
      {/* Hero Welcome Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.heroGreeting}>
              {language === "ar" ? `مرحباً، ${user?.full_name}` : `Welcome, ${user?.full_name}`}
            </Text>
            <Text style={styles.heroSub}>
              {language === "ar"
                ? "مساعدك الذكي لفهم القوانين الضريبية المصرية"
                : "Your Intelligent Guide to Egyptian Tax Laws"}
            </Text>
          </View>
          <TouchableOpacity onPress={() => router.push("/notifications")}>
            <Ionicons name="notifications-outline" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.heroBtn}
          onPress={() => router.push("/(tabs)/assistant")}
        >
          <Ionicons name="sparkles" size={18} color="#FFFFFF" />
          <Text style={styles.heroBtnText}>
            {language === "ar" ? "اسأل المساعد الضريبي الآن" : "Ask AI Tax Assistant"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Metrics */}
      <View style={styles.statsRow}>
        <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.statVal, { color: colors.text }]}>{data?.total_questions_asked ?? 0}</Text>
          <Text style={[styles.statLbl, { color: colors.textMuted }]}>
            {language === "ar" ? "الأسئلة" : "Questions"}
          </Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.statVal, { color: colors.text }]}>{data?.total_bookmarks ?? 0}</Text>
          <Text style={[styles.statLbl, { color: colors.textMuted }]}>
            {language === "ar" ? "المواد المحفوظة" : "Bookmarks"}
          </Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.statVal, { color: colors.text }]}>{data?.available_laws.length ?? 0}</Text>
          <Text style={[styles.statLbl, { color: colors.textMuted }]}>
            {language === "ar" ? "القوانين" : "Tax Laws"}
          </Text>
        </View>
      </View>

      {/* Recent Conversations */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {language === "ar" ? "المحادثات الأخيرة" : "Recent Conversations"}
        </Text>
        <TouchableOpacity onPress={() => router.push("/conversations")}>
          <Text style={{ color: palette.secondary, fontSize: 13, fontWeight: "700" }}>
            {language === "ar" ? "عرض الكل" : "View All"}
          </Text>
        </TouchableOpacity>
      </View>

      {(data?.recent_conversations || []).length === 0 ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            {language === "ar" ? "لا توجد محادثات بعد." : "No conversations yet."}
          </Text>
        </View>
      ) : (
        data?.recent_conversations.map((conv) => (
          <TouchableOpacity
            key={conv.id}
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => router.push({ pathname: "/(tabs)/assistant", params: { conversationId: conv.id } })}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
              {conv.title}
            </Text>
            {conv.last_message_preview && (
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }} numberOfLines={1}>
                {conv.last_message_preview}
              </Text>
            )}
          </TouchableOpacity>
        ))
      )}

      {/* Available Laws */}
      <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 12 }]}>
        {language === "ar" ? "القوانين الضريبية المتاحة" : "Available Tax Laws"}
      </Text>
      {data?.available_laws.map((law) => (
        <TouchableOpacity
          key={law.law_id}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => router.push("/(tabs)/laws")}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: palette.secondary, fontWeight: "800", fontSize: 13 }}>
              {language === "ar" ? `قانون ${law.number}` : `Law ${law.number}`}
            </Text>
            <StatusPill status="active" language={language} />
          </View>
          <Text style={[styles.cardTitle, { color: colors.text, marginTop: 6 }]} numberOfLines={2}>
            {law.title}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
            {law.active_count} {language === "ar" ? "سارية" : "active"} • {law.expired_count}{" "}
            {language === "ar" ? "منتهية" : "expired"}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { padding: 16, gap: 12 },
  heroCard: {
    backgroundColor: palette.primary,
    borderRadius: 20,
    padding: 18,
  },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  heroGreeting: { color: "#FFFFFF", fontSize: 19, fontWeight: "800" },
  heroSub: { color: "#CBD5E1", fontSize: 12, marginTop: 4 },
  heroBtn: {
    marginTop: 16,
    backgroundColor: palette.accent,
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  heroBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  statsRow: { flexDirection: "row", gap: 10 },
  statBox: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    alignItems: "center",
  },
  statVal: { fontSize: 20, fontWeight: "800" },
  statLbl: { fontSize: 11, marginTop: 2 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: "800" },
  card: { borderRadius: 16, borderWidth: 1, padding: 14 },
  cardTitle: { fontSize: 14, fontWeight: "700" },
});
