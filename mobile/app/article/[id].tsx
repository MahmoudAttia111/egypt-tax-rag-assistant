import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ActivityIndicator, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/contexts/AppContext";
import { mobileApi } from "@/services/api";
import { palette } from "@/constants/theme";
import { StatusPill } from "@/components/StatusPill";

export default function ArticleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { language, colors } = useApp();
  const queryClient = useQueryClient();

  const { data: article, isLoading } = useQuery({
    queryKey: ["mobile-article", id],
    queryFn: () => mobileApi.getArticle(id!),
    enabled: Boolean(id),
  });

  const { data: bookmarks = [] } = useQuery({
    queryKey: ["mobile-bookmarks"],
    queryFn: mobileApi.listBookmarks,
  });

  const existingBookmark = bookmarks.find((b) => b.article_id === id);

  const toggleBookmark = useMutation({
    mutationFn: async () => {
      if (existingBookmark) {
        await mobileApi.deleteBookmark(existingBookmark.id);
      } else if (article) {
        await mobileApi.createBookmark({ article_id: article.id, folder: "General" });
      }
    },
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ["mobile-bookmarks"] });
    },
  });

  if (isLoading || !article) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={palette.secondary} />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.headerRow}>
          <Text style={{ color: palette.secondary, fontSize: 16, fontWeight: "800" }}>
            {article.number} — {article.article}
          </Text>
          <StatusPill status={article.status} language={language} />
        </View>

        <Text style={[styles.title, { color: colors.text }]}>{article.title}</Text>

        <View style={styles.metaRow}>
          {article.effective_from && (
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              {language === "ar" ? "ساري من:" : "Effective from:"} {article.effective_from}
            </Text>
          )}
          {article.effective_to && (
            <Text style={{ color: "#BE123C", fontSize: 12 }}>
              {language === "ar" ? "ينتهي في:" : "Effective to:"} {article.effective_to}
            </Text>
          )}
        </View>

        {article.deadline_note && (
          <View style={styles.noteBox}>
            <Text style={{ color: "#92400E", fontSize: 12 }}>{article.deadline_note}</Text>
          </View>
        )}

        <Text style={[styles.body, { color: colors.text }]}>{article.text}</Text>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.surfaceMuted }]}
            onPress={() => {
              Clipboard.setStringAsync(article.text);
              Haptics.selectionAsync().catch(() => {});
            }}
          >
            <Ionicons name="copy-outline" size={16} color={colors.text} />
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 }}>
              {language === "ar" ? "نسخ" : "Copy"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.surfaceMuted }]}
            onPress={() => Share.share({ message: `${article.number} ${article.article}\n\n${article.text}` })}
          >
            <Ionicons name="share-outline" size={16} color={colors.text} />
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 }}>
              {language === "ar" ? "مشاركة" : "Share"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, { backgroundColor: palette.primary }]}
            onPress={() => toggleBookmark.mutate()}
          >
            <Ionicons
              name={existingBookmark ? "bookmark" : "bookmark-outline"}
              size={16}
              color="#FFFFFF"
            />
            <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>
              {existingBookmark
                ? language === "ar"
                  ? "محفوظة"
                  : "Saved"
                : language === "ar"
                ? "حفظ"
                : "Save"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { padding: 16 },
  card: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 12 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 15, fontWeight: "700", textAlign: "right" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  noteBox: { backgroundColor: "#FEF3C7", padding: 10, borderRadius: 10 },
  body: { fontSize: 15, lineHeight: 26, textAlign: "right" },
  actions: { flexDirection: "row", gap: 8, marginTop: 8 },
  btn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
});
