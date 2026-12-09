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
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "@/contexts/AppContext";
import { mobileApi } from "@/services/api";
import { extractMobileApiError } from "@/services/apiClient";
import { palette } from "@/constants/theme";

/**
 * Two steps: request a reset email, then enter the token from the email with a new password.
 * Also reachable as taxora://forgot-password?token=... so a reset link can open the app directly.
 */
export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string }>();
  const { language, colors } = useApp();
  const router = useRouter();
  const ar = language === "ar";

  const [step, setStep] = useState<"request" | "reset">(params.token ? "reset" : "request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState(params.token ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const requestReset = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await mobileApi.forgotPassword(email.trim());
      if (res.reset_token_preview) setToken(res.reset_token_preview); // development only
      setInfo(
        ar
          ? "إذا كان البريد مسجلاً، ستصلك رسالة برمز إعادة التعيين."
          : "If that email is registered, you'll receive a message with a reset token."
      );
      setStep("reset");
    } catch (err) {
      setError(extractMobileApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async () => {
    setError(null);
    if (newPassword.length < 8) {
      setError(ar ? "كلمة المرور يجب ألا تقل عن 8 أحرف." : "Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      await mobileApi.resetPassword({ token: token.trim(), new_password: newPassword });
      setDone(true);
    } catch (err) {
      setError(extractMobileApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.badge}>
              <Ionicons name="key-outline" size={26} color="#FFFFFF" />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>
              {ar ? "استعادة كلمة المرور" : "Reset your password"}
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {error && <Text style={styles.error}>{error}</Text>}
            {info && !done && <Text style={styles.info}>{info}</Text>}

            {done ? (
              <>
                <Text style={[styles.success]}>
                  {ar ? "تم تغيير كلمة المرور بنجاح." : "Your password has been reset."}
                </Text>
                <TouchableOpacity style={styles.btn} onPress={() => router.replace("/(auth)/login")}>
                  <Text style={styles.btnText}>{ar ? "تسجيل الدخول" : "Sign In"}</Text>
                </TouchableOpacity>
              </>
            ) : step === "request" ? (
              <>
                <Text style={[styles.label, { color: colors.text }]}>{ar ? "البريد الإلكتروني" : "Email"}</Text>
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="name@company.eg"
                  placeholderTextColor={colors.textMuted}
                />
                <TouchableOpacity style={styles.btn} onPress={requestReset} disabled={loading || !email.trim()}>
                  {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>{ar ? "إرسال" : "Send reset email"}</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={styles.linkBtn} onPress={() => setStep("reset")}>
                  <Text style={{ color: palette.secondary, fontSize: 13, fontWeight: "600" }}>
                    {ar ? "لدي رمز بالفعل" : "I already have a token"}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={[styles.label, { color: colors.text }]}>{ar ? "رمز إعادة التعيين" : "Reset token"}</Text>
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                  autoCapitalize="none"
                  value={token}
                  onChangeText={setToken}
                  placeholderTextColor={colors.textMuted}
                />
                <Text style={[styles.label, { color: colors.text }]}>{ar ? "كلمة المرور الجديدة" : "New password"}</Text>
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                  secureTextEntry
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="••••••••"
                  placeholderTextColor={colors.textMuted}
                />
                <TouchableOpacity style={styles.btn} onPress={resetPassword} disabled={loading || !token.trim()}>
                  {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>{ar ? "تعيين كلمة المرور" : "Set new password"}</Text>}
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity style={styles.linkBtn} onPress={() => router.replace("/(auth)/login")}>
              <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: "600" }}>
                {ar ? "العودة لتسجيل الدخول" : "Back to sign in"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, justifyContent: "center", padding: 20 },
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
  card: { borderRadius: 20, borderWidth: 1, padding: 20 },
  error: { backgroundColor: "#FFF1F2", color: "#BE123C", padding: 10, borderRadius: 10, fontSize: 12, marginBottom: 12 },
  info: { backgroundColor: "#EFF6FF", color: "#1D4ED8", padding: 10, borderRadius: 10, fontSize: 12, marginBottom: 12 },
  success: { color: "#047857", fontSize: 14, fontWeight: "700", textAlign: "center" },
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
