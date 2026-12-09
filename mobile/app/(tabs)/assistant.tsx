import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/contexts/AppContext";
import { mobileApi } from "@/services/api";
import { extractMobileApiError } from "@/services/apiClient";
import { palette } from "@/constants/theme";
import { StatusPill } from "@/components/StatusPill";
import type { MessageItem } from "@/types/api";

const isArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

export default function MobileAssistantScreen() {
  const params = useLocalSearchParams<{ conversationId?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { language, colors } = useApp();

  const [conversationId, setConversationId] = useState<string | undefined>(params.conversationId);
  const [input, setInput] = useState("");
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);

  useEffect(() => {
    if (params.conversationId) {
      setConversationId(params.conversationId);
    }
  }, [params.conversationId]);

  const { data: convDetail, isLoading } = useQuery({
    queryKey: ["mobile-conversation", conversationId],
    queryFn: () => mobileApi.getConversation(conversationId!),
    enabled: Boolean(conversationId),
  });

  const askMutation = useMutation({
    mutationFn: (q: string) =>
      mobileApi.ask({
        question: q,
        conversation_id: conversationId,
        language,
      }),
    onSuccess: (res) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setLastFailedQuestion(null);
      setConversationId(res.conversation_id);
      queryClient.invalidateQueries({ queryKey: ["mobile-conversation", res.conversation_id] });
      queryClient.invalidateQueries({ queryKey: ["mobile-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["mobile-conversations"] });
    },
    onError: (_err, q) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setLastFailedQuestion(q);
    },
  });

  const saveAnswerMutation = useMutation({
    mutationFn: async (msg: MessageItem) => {
      const msgs = convDetail?.messages || [];
      const idx = msgs.findIndex((m) => m.id === msg.id);
      const userMsg = idx > 0 ? msgs[idx - 1] : null;
      return mobileApi.createSavedAnswer({
        message_id: msg.id,
        title: userMsg?.content.slice(0, 70) || msg.content.slice(0, 70),
        question: userMsg?.content || "",
        answer: msg.content,
        status: msg.status,
        citations: msg.citations,
        notes: msg.notes,
      });
    },
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ["mobile-saved-answers"] });
    },
  });

  const handleSend = (text?: string) => {
    const q = (text ?? input).trim();
    if (!q || askMutation.isPending) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!text) setInput("");
    askMutation.mutate(q);
  };

  const handleCopy = async (content: string) => {
    await Clipboard.setStringAsync(content);
    Haptics.selectionAsync().catch(() => {});
  };

  const handleShare = async (msg: MessageItem) => {
    const refs = msg.citations.map((c) => c.ref).join(", ");
    await Share.share({
      message: `${msg.content}${refs ? `\n\nLegal References: ${refs}` : ""}\n\n— Taxora AI`,
    });
  };

  const messages = convDetail?.messages || [];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      {/* Top Toolbar */}
      <View style={[styles.topBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.push("/conversations")} style={styles.topBtn}>
          <Ionicons name="time-outline" size={18} color={palette.secondary} />
          <Text style={{ color: palette.secondary, fontSize: 12, fontWeight: "700" }}>
            {language === "ar" ? "السجل" : "History"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            setConversationId(undefined);
            setInput("");
          }}
          style={styles.topBtn}
        >
          <Ionicons name="add-circle-outline" size={18} color={palette.accent} />
          <Text style={{ color: palette.accent, fontSize: 12, fontWeight: "700" }}>
            {language === "ar" ? "محادثة جديدة" : "New Chat"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Disclaimer */}
      <View style={[styles.disclaimerBar, { backgroundColor: colors.surfaceMuted }]}>
        <Text style={{ color: colors.textMuted, fontSize: 11 }}>
          {language === "ar"
            ? "إجابات معلوماتية مبنية على القوانين المفهرسة ولا تغني عن مستشار ضريبي."
            : "Informational AI analysis grounded in indexed tax laws; not formal legal advice."}
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.secondary} />
        </View>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 12, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="sparkles-outline" size={40} color={palette.secondary} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {language === "ar" ? "اسأل Taxora AI" : "Ask Taxora AI"}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: "center" }}>
                {language === "ar"
                  ? "اكتب سؤالك الضريبي بالعربية أو الإنجليزية"
                  : "Ask any question about Egyptian tax laws 5/2025 or 6/2025"}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const rtl = isArabic(item.content);
            if (item.role === "user") {
              return (
                <View style={styles.userBubble}>
                  <Text style={[styles.userText, { textAlign: rtl ? "right" : "left" }]}>
                    {item.content}
                  </Text>
                </View>
              );
            }

            return (
              <View style={[styles.aiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.aiHeader}>
                  <Text style={{ color: palette.secondary, fontSize: 11, fontWeight: "800" }}>
                    {language === "ar" ? "شرح الذكاء الاصطناعي" : "AI EXPLANATION"}
                  </Text>
                  <StatusPill status={item.status} language={language} />
                </View>

                <Text
                  style={[
                    styles.aiText,
                    { color: colors.text, textAlign: rtl ? "right" : "left" },
                  ]}
                >
                  {item.content}
                </Text>

                {item.citations.length > 0 && (
                  <View style={[styles.citSection, { borderTopColor: colors.border }]}>
                    <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: "700", marginBottom: 6 }}>
                      {language === "ar" ? "المراجع القانونية الرسمية" : "OFFICIAL CITATIONS"}
                    </Text>
                    {item.citations.map((c, idx) => (
                      <View
                        key={idx}
                        style={[styles.citCard, { backgroundColor: colors.surfaceMuted }]}
                      >
                        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 12 }}>
                          {c.ref}
                        </Text>
                        <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                          {c.effective_from ? `From: ${c.effective_from}` : ""}{" "}
                          {c.effective_to ? `• To: ${c.effective_to}` : ""}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.actionsRow}>
                  <TouchableOpacity onPress={() => handleCopy(item.content)} style={styles.actionBtn}>
                    <Ionicons name="copy-outline" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleShare(item)} style={styles.actionBtn}>
                    <Ionicons name="share-outline" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => saveAnswerMutation.mutate(item)} style={styles.actionBtn}>
                    <Ionicons name="bookmark-outline" size={16} color={palette.accent} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}

      {askMutation.isPending && (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={palette.secondary} />
          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
            {language === "ar" ? "جاري تحليل المواد القانونية..." : "Analyzing Egyptian tax articles..."}
          </Text>
        </View>
      )}

      {askMutation.isError && (
        <View style={styles.errorBanner}>
          <Text style={{ color: "#BE123C", fontSize: 12, flex: 1 }}>
            {extractMobileApiError(askMutation.error)}
          </Text>
          {lastFailedQuestion && (
            <TouchableOpacity onPress={() => handleSend(lastFailedQuestion)}>
              <Text style={{ color: palette.secondary, fontWeight: "700", fontSize: 12 }}>
                {language === "ar" ? "إعادة" : "Retry"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Input */}
      <View style={[styles.inputRow, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          value={input}
          onChangeText={setInput}
          placeholder={language === "ar" ? "اكتب سؤالك هنا..." : "Ask a tax question..."}
          placeholderTextColor={colors.textMuted}
          multiline
        />
        <TouchableOpacity
          style={[styles.sendBtn, { opacity: input.trim() && !askMutation.isPending ? 1 : 0.5 }]}
          onPress={() => handleSend()}
          disabled={!input.trim() || askMutation.isPending}
        >
          <Ionicons name="send" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  topBtn: { flexDirection: "row", alignItems: "center", gap: 5 },
  disclaimerBar: { paddingHorizontal: 14, paddingVertical: 8 },
  emptyBox: { flex: 1, justifyContent: "center", alignItems: "center", paddingTop: 60, gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: "800" },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: palette.primary,
    borderRadius: 16,
    padding: 13,
    maxWidth: "85%",
  },
  userText: { color: "#FFFFFF", fontSize: 14, lineHeight: 20 },
  aiCard: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  aiHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  aiText: { fontSize: 14, lineHeight: 22 },
  citSection: { borderTopWidth: 1, paddingTop: 8, gap: 6 },
  citCard: { borderRadius: 10, padding: 8 },
  actionsRow: { flexDirection: "row", justifyContent: "flex-end", gap: 14, paddingTop: 4 },
  actionBtn: { padding: 4 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingBottom: 6 },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF1F2",
    padding: 10,
    marginHorizontal: 12,
    borderRadius: 10,
    gap: 8,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: palette.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
});
