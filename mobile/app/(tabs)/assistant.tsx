import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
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
import { pickDocument, pickImage, useVoiceRecording, type MediaError } from "@/hooks/useMediaInput";
import type { InputType, LocalMediaFile, MessageAttachment, MessageItem } from "@/types/api";

const isArabic = (s: string) => /[؀-ۿ]/.test(s);

interface AskPayload {
  question: string;
  input_type: InputType;
  attachments: MessageAttachment[];
}

interface ImageState {
  kind: "image" | "document";
  file: LocalMediaFile;
  extractedText: string | null;
}

function mediaErrorText(error: MediaError | null, ar: boolean): string | null {
  if (error === "permission") return ar ? "يلزم منح الإذن من إعدادات الجهاز." : "Permission is required. Enable it in device settings.";
  if (error === "too_large") return ar ? "الملف أكبر من الحد المسموح (4 ميجابايت للصور و10 للمستندات)." : "File is too large (4 MB for images, 10 MB for documents).";
  if (error === "failed") return ar ? "تعذر تشغيل التسجيل. حاول مرة أخرى." : "Recording failed. Please try again.";
  return null;
}

export default function MobileAssistantScreen() {
  const params = useLocalSearchParams<{ conversationId?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { language, colors } = useApp();
  const ar = language === "ar";

  const [conversationId, setConversationId] = useState<string | undefined>(params.conversationId);
  const [input, setInput] = useState("");
  const [lastFailedPayload, setLastFailedPayload] = useState<AskPayload | null>(null);
  const [image, setImage] = useState<ImageState | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<MediaError | null>(null);
  const voice = useVoiceRecording();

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
    mutationFn: (payload: AskPayload) =>
      mobileApi.ask({ ...payload, conversation_id: conversationId, language }),
    onSuccess: (res) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setLastFailedPayload(null);
      setConversationId(res.conversation_id);
      queryClient.invalidateQueries({ queryKey: ["mobile-conversation", res.conversation_id] });
      queryClient.invalidateQueries({ queryKey: ["mobile-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["mobile-conversations"] });
    },
    onError: (_err, payload) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setLastFailedPayload(payload);
    },
  });

  const extractMutation = useMutation({
    mutationFn: (file: LocalMediaFile) =>
      file.type.startsWith("image/") ? mobileApi.extractImage(file) : mobileApi.extractDocument(file),
    onSuccess: (res, file) => {
      setImage((prev) => (prev && prev.file.uri === file.uri ? { ...prev, extractedText: res.text } : prev));
    },
  });

  const transcribeMutation = useMutation({
    mutationFn: (file: LocalMediaFile) => mobileApi.transcribe(file, language),
    onSuccess: (res) => {
      Haptics.selectionAsync().catch(() => {});
      setVoiceTranscript(res.text);
      setInput((prev) => (prev.trim() ? `${prev.trim()} ${res.text}` : res.text));
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: (payload: { message_id: string; rating: "helpful" | "not_helpful" }) => mobileApi.submitFeedback(payload),
    onSuccess: () => {
      Haptics.selectionAsync().catch(() => {});
      queryClient.invalidateQueries({ queryKey: ["mobile-conversation", conversationId] });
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

  const attachImage = async (source: "camera" | "library") => {
    setMediaError(null);
    const { file, error } = await pickImage(source);
    if (error) setMediaError(error);
    if (!file) return;
    setImage({ kind: "image", file, extractedText: null });
    extractMutation.reset();
    extractMutation.mutate(file);
  };

  const attachDocument = async () => {
    setMediaError(null);
    const { file, error } = await pickDocument();
    if (error) setMediaError(error);
    if (!file) return;
    setImage({ kind: "document", file, extractedText: null });
    extractMutation.reset();
    extractMutation.mutate(file);
  };

  const chooseImageSource = () => {
    Alert.alert(ar ? "إرفاق صورة" : "Attach image", ar ? "صوّر مستنداً ضريبياً أو اختر صورة" : "Photograph a tax document or choose a photo", [
      { text: ar ? "الكاميرا" : "Camera", onPress: () => attachImage("camera") },
      { text: ar ? "معرض الصور" : "Photo library", onPress: () => attachImage("library") },
      { text: ar ? "إلغاء" : "Cancel", style: "cancel" },
    ]);
  };

  const toggleRecording = async () => {
    setMediaError(null);
    if (voice.isRecording) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      const file = await voice.stop();
      if (file) transcribeMutation.mutate(file);
      return;
    }
    const started = await voice.start((file) => {
      if (file) transcribeMutation.mutate(file);
    });
    if (started) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  const busy =
    askMutation.isPending || extractMutation.isPending || transcribeMutation.isPending || voice.isRecording;
  const imageReady = Boolean(image?.extractedText);
  const canSend = !busy && (input.trim().length >= 2 || imageReady);

  const sendPayload = (payload: AskPayload) => {
    if (askMutation.isPending) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    askMutation.mutate(payload);
  };

  const handleSend = () => {
    if (!canSend) return;
    const question = input.trim();
    const attachments: MessageAttachment[] = [];
    if (image?.extractedText) {
      attachments.push({ kind: image.kind, extracted_text: image.extractedText, filename: image.file.name });
    }
    const usedVoice = Boolean(voiceTranscript && question.includes(voiceTranscript.trim()));
    if (usedVoice && voiceTranscript) attachments.push({ kind: "voice", extracted_text: voiceTranscript });
    sendPayload({ question, input_type: image ? image.kind : usedVoice ? "voice" : "text", attachments });
    setInput("");
    setVoiceTranscript(null);
    setImage(null);
  };

  const handleCopy = async (content: string) => {
    await Clipboard.setStringAsync(content);
    Haptics.selectionAsync().catch(() => {});
  };

  const handleShare = async (msg: MessageItem) => {
    const refs = msg.citations.map((c) => c.ref).join(", ");
    await Share.share({
      message: `${msg.content}${refs ? `\n\n${ar ? "المراجع القانونية" : "Legal References"}: ${refs}` : ""}\n\n— Taxora AI`,
    });
  };

  const messages = convDetail?.messages || [];
  const errorText =
    mediaErrorText(mediaError || voice.error, ar) ||
    (extractMutation.isError ? extractMobileApiError(extractMutation.error) : null) ||
    (transcribeMutation.isError ? extractMobileApiError(transcribeMutation.error) : null);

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
          <Text style={{ color: palette.secondary, fontSize: 12, fontWeight: "700" }}>{ar ? "السجل" : "History"}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            setConversationId(undefined);
            setInput("");
            setImage(null);
          }}
          style={styles.topBtn}
        >
          <Ionicons name="add-circle-outline" size={18} color={palette.accent} />
          <Text style={{ color: palette.accent, fontSize: 12, fontWeight: "700" }}>{ar ? "محادثة جديدة" : "New Chat"}</Text>
        </TouchableOpacity>
      </View>

      {/* Disclaimer */}
      <View style={[styles.disclaimerBar, { backgroundColor: colors.surfaceMuted }]}>
        <Text style={{ color: colors.textMuted, fontSize: 11 }}>
          {ar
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
              <Text style={[styles.emptyTitle, { color: colors.text }]}>{ar ? "اسأل Taxora AI" : "Ask Taxora AI"}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: "center" }}>
                {ar
                  ? "اكتب سؤالك أو سجّله بصوتك أو أرفق صورة مستند ضريبي"
                  : "Type, speak, or attach a photo of a tax document"}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const rtl = isArabic(item.content);
            if (item.role === "user") {
              const img = item.attachments?.find((a) => a.kind === "image" || a.kind === "document");
              return (
                <View style={styles.userBubble}>
                  <Text style={[styles.userText, { textAlign: rtl ? "right" : "left" }]}>{item.content}</Text>
                  {item.input_type && item.input_type !== "text" && (
                    <View style={styles.userMeta}>
                      <Ionicons name={item.input_type === "voice" ? "mic-outline" : item.input_type === "document" ? "document-outline" : "image-outline"} size={12} color="#CBD5E1" />
                      <Text style={styles.userMetaText} numberOfLines={2}>
                        {item.input_type !== "voice"
                          ? `${img?.filename || (ar ? "ملف مرفق" : "Attached file")}${img ? ` — ${img.extracted_text}` : ""}`
                          : ar
                            ? "سؤال صوتي"
                            : "Voice question"}
                      </Text>
                    </View>
                  )}
                </View>
              );
            }

            return (
              <View style={[styles.aiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.aiHeader}>
                  <Text style={{ color: palette.secondary, fontSize: 11, fontWeight: "800" }}>
                    {ar ? "شرح الذكاء الاصطناعي" : "AI EXPLANATION"}
                  </Text>
                  <StatusPill status={item.status} language={language} />
                </View>

                <Text style={[styles.aiText, { color: colors.text, textAlign: rtl ? "right" : "left" }]}>{item.content}</Text>

                {item.notes.length > 0 && (
                  <View style={styles.notesBox}>
                    {item.notes.map((n, idx) => (
                      <Text key={idx} style={[styles.noteText, { textAlign: isArabic(n) ? "right" : "left" }]}>
                        • {n}
                      </Text>
                    ))}
                  </View>
                )}

                {item.citations.length > 0 && (
                  <View style={[styles.citSection, { borderTopColor: colors.border }]}>
                    <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: "700", marginBottom: 6 }}>
                      {ar ? "المراجع القانونية الرسمية" : "OFFICIAL CITATIONS"}
                    </Text>
                    {item.citations.map((c, idx) => (
                      <TouchableOpacity
                        key={idx}
                        disabled={!c.article_id}
                        onPress={() => c.article_id && router.push(`/article/${c.article_id}`)}
                        style={[styles.citCard, { backgroundColor: colors.surfaceMuted }]}
                      >
                        <View style={styles.citHeader}>
                          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 12, flex: 1 }}>{c.ref}</Text>
                          <StatusPill status={c.status} language={language} />
                        </View>
                        <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                          {c.effective_from ? `${ar ? "سارية من" : "From"}: ${c.effective_from}` : ""}
                          {c.effective_to ? ` • ${ar ? "حتى" : "To"}: ${c.effective_to}` : ""}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    onPress={() => feedbackMutation.mutate({ message_id: item.id, rating: "helpful" })}
                    style={styles.actionBtn}
                    accessibilityLabel={ar ? "مفيدة" : "Helpful"}
                  >
                    <Ionicons
                      name={item.feedback_rating === "helpful" ? "thumbs-up" : "thumbs-up-outline"}
                      size={16}
                      color={item.feedback_rating === "helpful" ? "#059669" : colors.textMuted}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => feedbackMutation.mutate({ message_id: item.id, rating: "not_helpful" })}
                    style={styles.actionBtn}
                    accessibilityLabel={ar ? "غير مفيدة" : "Not helpful"}
                  >
                    <Ionicons
                      name={item.feedback_rating === "not_helpful" ? "thumbs-down" : "thumbs-down-outline"}
                      size={16}
                      color={item.feedback_rating === "not_helpful" ? "#E11D48" : colors.textMuted}
                    />
                  </TouchableOpacity>
                  <View style={{ flex: 1 }} />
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
            {ar ? "جاري تحليل المواد القانونية..." : "Analyzing Egyptian tax articles..."}
          </Text>
        </View>
      )}

      {askMutation.isError && (
        <View style={styles.errorBanner}>
          <Text style={{ color: "#BE123C", fontSize: 12, flex: 1 }}>{extractMobileApiError(askMutation.error)}</Text>
          {lastFailedPayload && (
            <TouchableOpacity onPress={() => sendPayload(lastFailedPayload)}>
              <Text style={{ color: palette.secondary, fontWeight: "700", fontSize: 12 }}>{ar ? "إعادة" : "Retry"}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {errorText && (
        <View style={styles.errorBanner}>
          <Text style={{ color: "#BE123C", fontSize: 12, flex: 1 }}>{errorText}</Text>
        </View>
      )}

      {/* Image attachment preview */}
      {image && (
        <View style={[styles.attachRow, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          {image.kind === "image" ? (
            <Image source={{ uri: image.file.uri }} style={styles.thumb} />
          ) : (
            <Ionicons name="document-text-outline" size={36} color={palette.secondary} />
          )}
          <View style={{ flex: 1 }}>
            {extractMutation.isPending ? (
              <View style={styles.inlineRow}>
                <ActivityIndicator size="small" color={palette.secondary} />
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>{ar ? "جاري قراءة الملف..." : "Reading file..."}</Text>
              </View>
            ) : (
              <Text
                numberOfLines={3}
                style={{ color: colors.text, fontSize: 12, textAlign: image.extractedText && isArabic(image.extractedText) ? "right" : "left" }}
              >
                {image.extractedText ?? ""}
              </Text>
            )}
          </View>
          <TouchableOpacity onPress={() => setImage(null)} accessibilityLabel={ar ? "إزالة المرفق" : "Remove attachment"}>
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      {/* Input */}
      <View style={[styles.inputRow, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <TouchableOpacity
          onPress={chooseImageSource}
          disabled={busy}
          style={[styles.iconBtn, { opacity: busy ? 0.4 : 1 }]}
          accessibilityLabel={ar ? "إرفاق صورة" : "Attach image"}
        >
          <Ionicons name="image-outline" size={22} color={palette.secondary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={attachDocument}
          disabled={busy}
          style={[styles.iconBtn, { opacity: busy ? 0.4 : 1 }]}
          accessibilityLabel={ar ? "رفع مستند" : "Upload document"}
        >
          <Ionicons name="attach-outline" size={22} color={palette.secondary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={toggleRecording}
          disabled={askMutation.isPending || transcribeMutation.isPending || extractMutation.isPending}
          style={[styles.iconBtn, voice.isRecording && styles.recordingBtn]}
          accessibilityLabel={voice.isRecording ? (ar ? "إيقاف التسجيل" : "Stop recording") : ar ? "تسجيل صوتي" : "Record voice"}
        >
          {transcribeMutation.isPending ? (
            <ActivityIndicator size="small" color={palette.secondary} />
          ) : (
            <Ionicons name={voice.isRecording ? "stop" : "mic-outline"} size={22} color={voice.isRecording ? "#FFFFFF" : palette.secondary} />
          )}
        </TouchableOpacity>
        <TextInput
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.border, textAlign: input ? (isArabic(input) ? "right" : "left") : ar ? "right" : "left" },
          ]}
          value={input}
          onChangeText={setInput}
          editable={!voice.isRecording}
          placeholder={
            voice.isRecording
              ? ar
                ? "جاري التسجيل... اضغط للإيقاف"
                : "Recording... tap stop when done"
              : transcribeMutation.isPending
                ? ar
                  ? "جاري تحويل الصوت لنص..."
                  : "Transcribing..."
                : ar
                  ? "اكتب سؤالك هنا..."
                  : "Ask a tax question..."
          }
          placeholderTextColor={colors.textMuted}
          multiline
        />
        <TouchableOpacity
          style={[styles.sendBtn, { opacity: canSend ? 1 : 0.5 }]}
          onPress={handleSend}
          disabled={!canSend}
          accessibilityLabel={ar ? "إرسال" : "Send"}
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
  userMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.3)",
  },
  userMetaText: { color: "#CBD5E1", fontSize: 11, flex: 1 },
  aiCard: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  aiHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  aiText: { fontSize: 14, lineHeight: 22 },
  notesBox: { backgroundColor: "#FFFBEB", borderRadius: 10, padding: 8, gap: 4 },
  noteText: { color: "#92400E", fontSize: 12, lineHeight: 18 },
  citSection: { borderTopWidth: 1, paddingTop: 8, gap: 6 },
  citCard: { borderRadius: 10, padding: 8, gap: 3 },
  citHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  actionsRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingTop: 4 },
  actionBtn: { padding: 4 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingBottom: 6 },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF1F2",
    padding: 10,
    marginHorizontal: 12,
    marginBottom: 6,
    borderRadius: 10,
    gap: 8,
  },
  attachRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderTopWidth: 1 },
  thumb: { width: 48, height: 48, borderRadius: 8 },
  inlineRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    padding: 10,
    borderTopWidth: 1,
  },
  iconBtn: { width: 40, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  recordingBtn: { backgroundColor: "#E11D48" },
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
