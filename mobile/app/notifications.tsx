import { useState } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/contexts/AppContext";
import { mobileApi } from "@/services/api";
import { registerForPushNotificationsAsync } from "@/services/notifications";
import { palette } from "@/constants/theme";
import { StatusPill } from "@/components/StatusPill";

export default function NotificationsScreen() {
  const { language, colors } = useApp();
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["mobile-dashboard"],
    queryFn: mobileApi.dashboard,
  });

  const handleEnablePush = async () => {
    const res = await registerForPushNotificationsAsync();
    setPushStatus(
      res.granted
        ? language === "ar"
          ? "تم تفعيل إشعارات الجهاز بنجاح."
          : "Push notifications enabled on this device."
        : language === "ar"
        ? "تعذر تفعيل الإشعارات أو لم يتم منح الإذن."
        : "Push permissions were not granted or unsupported on this runtime."
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.pushBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>
            {language === "ar" ? "تنبيهات المهل الضريبية" : "Statutory Deadline Alerts"}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
            {pushStatus ||
              (language === "ar"
                ? "فعّل الإشعارات لمتابعة المهل وتواريخ سريان القوانين."
                : "Enable notifications for legislative effective-date updates.")}
          </Text>
        </View>
        <TouchableOpacity style={styles.enableBtn} onPress={handleEnablePush}>
          <Ionicons name="notifications-outline" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={data?.upcoming_or_expiring_notices || []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        renderItem={({ item }) => (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.row}>
              <Text style={{ color: palette.secondary, fontWeight: "800", fontSize: 13 }}>
                {item.number} — {item.article}
              </Text>
              <StatusPill status={item.status} language={language} />
            </View>
            {item.deadline_note && (
              <Text style={{ color: colors.text, fontSize: 13 }}>{item.deadline_note}</Text>
            )}
            {item.effective_to && (
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                {language === "ar" ? `تاريخ الانتهاء: ${item.effective_to}` : `Expired on: ${item.effective_to}`}
              </Text>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pushBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    margin: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  enableBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: palette.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
});
