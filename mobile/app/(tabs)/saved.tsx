import { useEffect, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/contexts/AppContext";
import { mobileApi } from "@/services/api";
import { offlineCache } from "@/services/storage";
import { palette } from "@/constants/theme";
import { StatusPill } from "@/components/StatusPill";
import type { BookmarkItem, SavedAnswerItem } from "@/types/api";

export default function MobileSavedScreen() {
  const { language, colors } = useApp();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<"articles" | "answers">("articles");
  const [offlineBookmarks, setOfflineBookmarks] = useState<{ cachedAt: string | null; items: BookmarkItem[] }>({
    cachedAt: null,
    items: [],
  });
  const [offlineAnswers, setOfflineAnswers] = useState<{ cachedAt: string | null; items: SavedAnswerItem[] }>({
    cachedAt: null,
    items: [],
  });

  const bookmarksQuery = useQuery({
    queryKey: ["mobile-bookmarks"],
    queryFn: async () => {
      const rows = await mobileApi.listBookmarks();
      await offlineCache.saveBookmarks(rows);
      return rows;
    },
  });

  const answersQuery = useQuery({
    queryKey: ["mobile-saved-answers"],
    queryFn: async () => {
      const rows = await mobileApi.listSavedAnswers();
      await offlineCache.saveAnswers(rows);
      return rows;
    },
  });

  useEffect(() => {
    offlineCache.loadBookmarks().then(setOfflineBookmarks);
    offlineCache.loadAnswers().then(setOfflineAnswers);
  }, []);

  const deleteBookmark = useMutation({
    mutationFn: (id: string) => mobileApi.deleteBookmark(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["mobile-bookmarks"] }),
  });

  const deleteAnswer = useMutation({
    mutationFn: (id: string) => mobileApi.deleteSavedAnswer(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["mobile-saved-answers"] }),
  });

  const isOfflineFallback = bookmarksQuery.isError || answersQuery.isError;
  const activeBookmarks = bookmarksQuery.data ?? offlineBookmarks.items;
  const activeAnswers = answersQuery.data ?? offlineAnswers.items;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.tabRow, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => setTab("articles")}
          style={[styles.tabBtn, tab === "articles" && { backgroundColor: palette.primary }]}
        >
          <Text style={{ color: tab === "articles" ? "#FFFFFF" : colors.text, fontWeight: "700", fontSize: 13 }}>
            {language === "ar" ? `المواد (${activeBookmarks.length})` : `Articles (${activeBookmarks.length})`}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab("answers")}
          style={[styles.tabBtn, tab === "answers" && { backgroundColor: palette.primary }]}
        >
          <Text style={{ color: tab === "answers" ? "#FFFFFF" : colors.text, fontWeight: "700", fontSize: 13 }}>
            {language === "ar" ? `الإجابات (${activeAnswers.length})` : `Answers (${activeAnswers.length})`}
          </Text>
        </TouchableOpacity>
      </View>

      {isOfflineFallback && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline-outline" size={16} color="#92400E" />
          <Text style={styles.offlineText}>
            {language === "ar"
              ? "وضع عدم الاتصال: يتم عرض نسخة مخزنة محلياً. تحقق بالإنترنت للتأكد من حالة السريان الحالية."
              : "Offline Mode: Showing locally cached content. Reconnect to verify current statutory effective status."}
          </Text>
        </View>
      )}

      {tab === "articles" ? (
        <FlatList
          data={activeBookmarks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          ListEmptyComponent={
            <Text style={{ textAlign: "center", color: colors.textMuted, marginTop: 40 }}>
              {language === "ar" ? "لا توجد مواد محفوظة." : "No saved articles yet."}
            </Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => router.push({ pathname: "/article/[id]", params: { id: item.article_id } })}
            >
              <View style={styles.cardTop}>
                <Text style={{ color: palette.secondary, fontWeight: "800", fontSize: 13 }}>
                  {item.law_number} — {item.article_label}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <StatusPill status={item.article_status} language={language} />
                  {!isOfflineFallback && (
                    <TouchableOpacity onPress={() => deleteBookmark.mutate(item.id)}>
                      <Ionicons name="trash-outline" size={16} color="#E11D48" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              {item.article_text && (
                <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: "right" }} numberOfLines={3}>
                  {item.article_text}
                </Text>
              )}
            </TouchableOpacity>
          )}
        />
      ) : (
        <FlatList
          data={activeAnswers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          ListEmptyComponent={
            <Text style={{ textAlign: "center", color: colors.textMuted, marginTop: 40 }}>
              {language === "ar" ? "لا توجد إجابات محفوظة." : "No saved answers yet."}
            </Text>
          }
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.cardTop}>
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13, flex: 1 }}>
                  {item.title || item.question}
                </Text>
                {!isOfflineFallback && (
                  <TouchableOpacity onPress={() => deleteAnswer.mutate(item.id)}>
                    <Ionicons name="trash-outline" size={16} color="#E11D48" />
                  </TouchableOpacity>
                )}
              </View>
              <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 20 }}>{item.answer}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabRow: { flexDirection: "row", padding: 10, gap: 8, borderBottomWidth: 1 },
  tabBtn: { flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF3C7",
    padding: 10,
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: 10,
  },
  offlineText: { color: "#92400E", fontSize: 11, flex: 1 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 6 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
});
