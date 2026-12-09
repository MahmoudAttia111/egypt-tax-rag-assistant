import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/contexts/AppContext";
import { palette } from "@/constants/theme";

export default function SplashIndexScreen() {
  const { isLoading, isAuthenticated, onboarded, language } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!onboarded) {
      router.replace("/onboarding");
    } else if (!isAuthenticated) {
      router.replace("/(auth)/login");
    } else {
      router.replace("/(tabs)");
    }
  }, [isLoading, isAuthenticated, onboarded, router]);

  return (
    <View style={styles.container}>
      <View style={styles.logoBox}>
        <Ionicons name="scale" size={38} color="#FFFFFF" />
      </View>
      <Text style={styles.title}>Taxora AI</Text>
      <Text style={styles.subtitle}>
        {language === "ar"
          ? "مساعدك الذكي لفهم القوانين الضريبية المصرية"
          : "Your Intelligent Guide to Egyptian Tax Laws"}
      </Text>
      <ActivityIndicator color={palette.accent} size="large" style={{ marginTop: 28 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.primary,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  logoBox: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: palette.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
  },
  subtitle: {
    color: "#CBD5E1",
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
  },
});
