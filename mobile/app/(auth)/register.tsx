import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "@/contexts/AppContext";
import { extractMobileApiError } from "@/services/apiClient";
import { palette } from "@/constants/theme";

export default function RegisterScreen() {
  const { register, language, colors } = useApp();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [profession, setProfession] = useState("accountant");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    setError(null);
    setLoading(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        profession,
        language,
      });
      router.replace("/(tabs)");
    } catch (err) {
      setError(extractMobileApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={[styles.title, { color: colors.text }]}>
            {language === "ar" ? "إنشاء حساب Taxora AI" : "Create Taxora AI Account"}
          </Text>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {error && <Text style={styles.error}>{error}</Text>}

            <Text style={[styles.label, { color: colors.text }]}>
              {language === "ar" ? "الاسم الكامل" : "Full Name"}
            </Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
              value={fullName}
              onChangeText={setFullName}
            />

            <Text style={[styles.label, { color: colors.text }]}>
              {language === "ar" ? "البريد الإلكتروني" : "Email"}
            </Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={[styles.label, { color: colors.text }]}>
              {language === "ar" ? "المهنة" : "Profession"}
            </Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
              value={profession}
              onChangeText={setProfession}
            />

            <Text style={[styles.label, { color: colors.text }]}>
              {language === "ar" ? "كلمة المرور (8 أحرف على الأقل)" : "Password (min 8 chars)"}
            </Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border }]}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <TouchableOpacity style={styles.btn} onPress={handleRegister} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.btnText}>
                  {language === "ar" ? "إنشاء الحساب" : "Create Account"}
                </Text>
              )}
            </TouchableOpacity>

            <Link href="/(auth)/login" asChild>
              <TouchableOpacity style={styles.linkBtn}>
                <Text style={{ color: palette.secondary, fontSize: 13, fontWeight: "600" }}>
                  {language === "ar" ? "لديك حساب بالفعل؟ تسجيل الدخول" : "Already have an account? Sign In"}
                </Text>
              </TouchableOpacity>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, justifyContent: "center", padding: 20 },
  title: { fontSize: 22, fontWeight: "800", textAlign: "center", marginBottom: 20 },
  card: { borderRadius: 20, borderWidth: 1, padding: 20 },
  error: {
    backgroundColor: "#FFF1F2",
    color: "#BE123C",
    padding: 10,
    borderRadius: 10,
    fontSize: 12,
    marginBottom: 12,
  },
  label: { fontSize: 12, fontWeight: "700", marginBottom: 6, marginTop: 8 },
  input: { height: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 14 },
  btn: {
    backgroundColor: palette.primary,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
  },
  btnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  linkBtn: { marginTop: 14, alignItems: "center" },
});
