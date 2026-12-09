import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "@/contexts/AppContext";
import { extractMobileApiError } from "@/services/apiClient";
import { palette } from "@/constants/theme";

export default function LoginScreen() {
  const { login, language, colors } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)");
    } catch (err) {
      setError(extractMobileApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.container}
      >
        <View style={styles.header}>
          <View style={styles.badge}>
            <Ionicons name="scale" size={26} color="#FFFFFF" />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            {language === "ar" ? "تسجيل الدخول إلى Taxora AI" : "Sign in to Taxora AI"}
          </Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            {language === "ar"
              ? "مساعدك الذكي للقوانين الضريبية المصرية"
              : "Your Intelligent Guide to Egyptian Tax Laws"}
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {error && <Text style={styles.error}>{error}</Text>}

          <Text style={[styles.label, { color: colors.text }]}>
            {language === "ar" ? "البريد الإلكتروني" : "Email"}
          </Text>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            placeholder="name@company.eg"
            placeholderTextColor={colors.textMuted}
          />

          <Text style={[styles.label, { color: colors.text }]}>
            {language === "ar" ? "كلمة المرور" : "Password"}
          </Text>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor={colors.textMuted}
          />

          <TouchableOpacity style={styles.btn} onPress={handleLogin} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.btnText}>{language === "ar" ? "دخول" : "Sign In"}</Text>
            )}
          </TouchableOpacity>

          <Link href="/(auth)/forgot-password" asChild>
            <TouchableOpacity style={styles.linkBtn}>
              <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: "600" }}>
                {language === "ar" ? "نسيت كلمة المرور؟" : "Forgot password?"}
              </Text>
            </TouchableOpacity>
          </Link>

          <Link href="/(auth)/register" asChild>
            <TouchableOpacity style={styles.linkBtn}>
              <Text style={{ color: palette.secondary, fontSize: 13, fontWeight: "600" }}>
                {language === "ar" ? "ليس لديك حساب؟ أنشئ حساباً جديداً" : "Don't have an account? Register"}
              </Text>
            </TouchableOpacity>
          </Link>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, justifyContent: "center", padding: 20 },
  header: { alignItems: "center", marginBottom: 24 },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: palette.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  title: { fontSize: 22, fontWeight: "800", textAlign: "center" },
  sub: { fontSize: 13, marginTop: 4, textAlign: "center" },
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
  input: {
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
  },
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
