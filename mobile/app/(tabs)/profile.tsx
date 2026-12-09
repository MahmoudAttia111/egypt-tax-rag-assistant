import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/contexts/AppContext";
import { palette } from "@/constants/theme";

export default function MobileProfileScreen() {
  const { user, language, setLanguage, isDark, setTheme, logout, colors } = useApp();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.replace("/(auth)/login");
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <View style={[styles.profileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user?.full_name?.charAt(0).toUpperCase() || "T"}</Text>
        </View>
        <Text style={[styles.name, { color: colors.text }]}>{user?.full_name}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>{user?.email}</Text>
        {user?.profession && (
          <Text style={{ color: palette.accent, fontSize: 12, fontWeight: "700", marginTop: 4 }}>
            {user.profession}
          </Text>
        )}
      </View>

      <View style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TouchableOpacity style={styles.row} onPress={() => router.push("/settings")}>
          <Ionicons name="settings-outline" size={20} color={palette.secondary} />
          <Text style={[styles.rowText, { color: colors.text }]}>
            {language === "ar" ? "إعدادات الحساب" : "Account Settings"}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.row} onPress={() => router.push("/notifications")}>
          <Ionicons name="notifications-outline" size={20} color={palette.secondary} />
          <Text style={[styles.rowText, { color: colors.text }]}>
            {language === "ar" ? "الإشعارات والتنبيهات" : "Notifications"}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() => setLanguage(language === "ar" ? "en" : "ar")}
        >
          <Ionicons name="globe-outline" size={20} color={palette.accent} />
          <Text style={[styles.rowText, { color: colors.text }]}>
            {language === "ar" ? "اللغة: العربية (اضغط للتبديل)" : "Language: English (Tap to switch)"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.row}
          onPress={() => setTheme(isDark ? "light" : "dark")}
        >
          <Ionicons name={isDark ? "sunny-outline" : "moon-outline"} size={20} color={palette.accent} />
          <Text style={[styles.rowText, { color: colors.text }]}>
            {isDark
              ? language === "ar"
                ? "الوضع الداكن (اضغط للتغيير)"
                : "Dark Mode (Tap to switch)"
              : language === "ar"
              ? "الوضع الفاتح (اضغط للتغيير)"
              : "Light Mode (Tap to switch)"}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={18} color="#FFFFFF" />
        <Text style={styles.logoutText}>{language === "ar" ? "تسجيل الخروج" : "Sign Out"}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  profileCard: { borderRadius: 20, borderWidth: 1, padding: 20, alignItems: "center" },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: palette.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  avatarText: { color: "#FFFFFF", fontSize: 24, fontWeight: "800" },
  name: { fontSize: 18, fontWeight: "800" },
  menuCard: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  rowText: { flex: 1, fontSize: 14, fontWeight: "600" },
  logoutBtn: {
    backgroundColor: "#E11D48",
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  logoutText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
});
