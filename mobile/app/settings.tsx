import { useState } from "react";
import { ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useApp } from "@/contexts/AppContext";
import { mobileApi } from "@/services/api";
import { palette } from "@/constants/theme";

export default function MobileSettingsScreen() {
  const { user, setUserDirect, language, setLanguage, isDark, setTheme, colors } = useApp();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [profession, setProfession] = useState(user?.profession || "");
  const [notificationsEnabled, setNotificationsEnabled] = useState(user?.notifications_enabled ?? true);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = async () => {
    const updated = await mobileApi.updateProfile({ full_name: fullName, profession });
    const prefUpdated = await mobileApi.updatePreferences({
      language,
      theme: isDark ? "dark" : "light",
      notifications_enabled: notificationsEnabled,
    });
    setUserDirect(prefUpdated || updated);
    setMsg(language === "ar" ? "تم حفظ الإعدادات" : "Settings saved");
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      {msg && <Text style={styles.msg}>{msg}</Text>}

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.text }]}>
          {language === "ar" ? "الاسم الكامل" : "Full Name"}
        </Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          value={fullName}
          onChangeText={setFullName}
        />

        <Text style={[styles.label, { color: colors.text }]}>
          {language === "ar" ? "المهنة" : "Profession"}
        </Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          value={profession}
          onChangeText={setProfession}
        />

        <View style={styles.switchRow}>
          <Text style={{ color: colors.text, fontWeight: "600" }}>
            {language === "ar" ? "الوضع الداكن" : "Dark Mode"}
          </Text>
          <Switch value={isDark} onValueChange={(v) => setTheme(v ? "dark" : "light")} />
        </View>

        <View style={styles.switchRow}>
          <Text style={{ color: colors.text, fontWeight: "600" }}>
            {language === "ar" ? "اللغة العربية (RTL)" : "Arabic Language (RTL)"}
          </Text>
          <Switch value={language === "ar"} onValueChange={(v) => setLanguage(v ? "ar" : "en")} />
        </View>

        <View style={styles.switchRow}>
          <Text style={{ color: colors.text, fontWeight: "600" }}>
            {language === "ar" ? "الإشعارات" : "Notifications"}
          </Text>
          <Switch value={notificationsEnabled} onValueChange={setNotificationsEnabled} />
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 15 }}>
            {language === "ar" ? "حفظ التغييرات" : "Save Changes"}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  msg: { backgroundColor: "#ECFDF5", color: "#047857", padding: 10, borderRadius: 10, fontSize: 13 },
  card: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 10 },
  label: { fontSize: 12, fontWeight: "700" },
  input: { height: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 14 },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  saveBtn: {
    backgroundColor: palette.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
});
