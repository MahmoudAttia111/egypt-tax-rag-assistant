import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertCircle, FileText, ImagePlus, Loader2, Paperclip, Mic, Send, Square, X } from "lucide-react";
import { chatApi } from "@/services/api";
import { extractApiError } from "@/services/apiClient";
import { t } from "@/lib/i18n";
import { isArabicText } from "@/lib/utils";
import { isVoiceRecordingSupported, useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { Button } from "@/components/ui/Button";
import type { InputType, Language, MessageAttachment } from "@/types/api";

export interface ComposerPayload {
  question: string;
  input_type: InputType;
  attachments: MessageAttachment[];
}

interface ImageAttachmentState {
  kind: "image" | "document";
  file: File;
  previewUrl: string;
  extractedText: string | null;
}

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_MB = 4;
const DOCUMENT_EXTENSIONS = [".pdf", ".docx", ".txt"];
const MAX_DOCUMENT_MB = 10;

function formatSeconds(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function ChatComposer({
  language,
  isSending,
  onSend,
}: {
  language: Language;
  isSending: boolean;
  onSend: (payload: ComposerPayload) => void;
}) {
  const [input, setInput] = useState("");
  const [image, setImage] = useState<ImageAttachmentState | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const voiceSupported = isVoiceRecordingSupported();

  // Revoke the preview URL only when the image is replaced/removed or the composer unmounts.
  const previewUrl = image?.previewUrl;
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const extractMutation = useMutation({
    mutationFn: (file: File) =>
      file.type.startsWith("image/") ? chatApi.extractImage(file) : chatApi.extractDocument(file),
    onSuccess: (res, file) => {
      setImage((prev) => (prev && prev.file === file ? { ...prev, extractedText: res.text } : prev));
    },
  });

  const transcribeMutation = useMutation({
    mutationFn: (audio: { blob: Blob; filename: string }) =>
      chatApi.transcribe(audio.blob, audio.filename, language),
    onSuccess: (res) => {
      setVoiceTranscript(res.text);
      setInput((prev) => (prev.trim() ? `${prev.trim()} ${res.text}` : res.text));
    },
  });

  const recorder = useVoiceRecorder((audio) => transcribeMutation.mutate(audio));

  const attachImage = (file: File | undefined | null) => {
    setLocalError(null);
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setLocalError(language === "ar" ? "صيغة الصورة غير مدعومة. استخدم JPEG أو PNG أو WebP." : "Unsupported image type. Use JPEG, PNG or WebP.");
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setLocalError(language === "ar" ? `حجم الصورة أكبر من ${MAX_IMAGE_MB} ميجابايت.` : `Image is larger than ${MAX_IMAGE_MB} MB.`);
      return;
    }
    setImage({ kind: "image", file, previewUrl: URL.createObjectURL(file), extractedText: null });
    extractMutation.reset();
    extractMutation.mutate(file);
  };

  const attachDocument = (file: File | undefined | null) => {
    setLocalError(null);
    if (!file) return;
    if (!DOCUMENT_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext))) {
      setLocalError(language === "ar" ? "صيغة الملف غير مدعومة. استخدم PDF أو DOCX أو TXT." : "Unsupported file. Use PDF, DOCX or TXT.");
      return;
    }
    if (file.size > MAX_DOCUMENT_MB * 1024 * 1024) {
      setLocalError(language === "ar" ? `حجم الملف أكبر من ${MAX_DOCUMENT_MB} ميجابايت.` : `File is larger than ${MAX_DOCUMENT_MB} MB.`);
      return;
    }
    setImage({ kind: "document", file, previewUrl: "", extractedText: null });
    extractMutation.reset();
    extractMutation.mutate(file);
  };

  const removeImage = () => {
    setImage(null);
    extractMutation.reset();
  };

  const busy = isSending || extractMutation.isPending || transcribeMutation.isPending || recorder.isRecording;
  const imageReady = Boolean(image?.extractedText);
  const canSend = !busy && (input.trim().length >= 2 || imageReady);

  const handleSubmit = () => {
    if (!canSend) return;
    const question = input.trim();
    const attachments: MessageAttachment[] = [];
    if (image?.extractedText) {
      attachments.push({ kind: image.kind, extracted_text: image.extractedText, filename: image.file.name });
    }
    const usedVoice = Boolean(voiceTranscript && question.includes(voiceTranscript.trim()));
    if (usedVoice && voiceTranscript) {
      attachments.push({ kind: "voice", extracted_text: voiceTranscript });
    }
    onSend({
      question,
      input_type: image ? image.kind : usedVoice ? "voice" : "text",
      attachments,
    });
    setInput("");
    setVoiceTranscript(null);
    removeImage();
  };

  const recorderError =
    recorder.error === "permission"
      ? language === "ar"
        ? "تعذر الوصول إلى الميكروفون. تحقق من أذونات المتصفح."
        : "Microphone access was denied. Check your browser permissions."
      : recorder.error === "unsupported"
        ? language === "ar"
          ? "المتصفح لا يدعم التسجيل الصوتي."
          : "This browser does not support voice recording."
        : null;

  const errorText =
    localError ||
    recorderError ||
    (extractMutation.isError ? extractApiError(extractMutation.error) : null) ||
    (transcribeMutation.isError ? extractApiError(transcribeMutation.error) : null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit();
      }}
      className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111C30] sm:p-4"
    >
      {image && (
        <div className="mb-2 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-900/60">
          {image.kind === "image" ? (
            <img src={image.previewUrl} alt={image.file.name} className="h-16 w-16 shrink-0 rounded-lg object-cover" />
          ) : (
            <FileText className="h-16 w-16 shrink-0 p-3 text-slate-500" />
          )}
          <div className="min-w-0 flex-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-semibold text-slate-700 dark:text-slate-200">{image.file.name}</span>
              <button
                type="button"
                onClick={removeImage}
                aria-label={t(language, "removeAttachment")}
                className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {extractMutation.isPending ? (
              <span className="mt-1 inline-flex items-center gap-1.5 text-slate-500">
                <Loader2 className="h-3 w-3 animate-spin" /> {t(language, image.kind === "image" ? "readingImage" : "readingDocument")}
              </span>
            ) : image.extractedText ? (
              <p
                dir={isArabicText(image.extractedText) ? "rtl" : "ltr"}
                className="mt-1 line-clamp-3 whitespace-pre-wrap text-slate-600 dark:text-slate-300"
              >
                <strong>{t(language, image.kind === "image" ? "extractedFromImage" : "extractedFromDocument")}:</strong> {image.extractedText}
              </p>
            ) : null}
          </div>
        </div>
      )}

      {errorText && (
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{errorText}</span>
        </div>
      )}

      {recorder.isRecording ? (
        <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 dark:border-rose-900 dark:bg-rose-950/30">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
          <span className="flex-1 text-sm font-medium text-rose-700 dark:text-rose-200">
            {language === "ar" ? "جاري التسجيل" : "Recording"} {formatSeconds(recorder.seconds)}
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={recorder.cancel}>
            <X className="h-4 w-4" />
          </Button>
          <Button type="button" size="sm" onClick={recorder.stop} aria-label={t(language, "stopRecording")}>
            <Square className="h-3.5 w-3.5" />
            <span>{t(language, "stopRecording")}</span>
          </Button>
        </div>
      ) : (
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(",")}
            className="hidden"
            data-testid="image-input"
            onChange={(e) => {
              attachImage(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="px-3"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            aria-label={t(language, "attachImage")}
            title={t(language, "attachImage")}
          >
            <ImagePlus className="h-5 w-5" />
          </Button>
          <input
            ref={documentInputRef}
            type="file"
            accept={DOCUMENT_EXTENSIONS.join(",")}
            className="hidden"
            data-testid="document-input"
            onChange={(e) => {
              attachDocument(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="px-3"
            disabled={busy}
            onClick={() => documentInputRef.current?.click()}
            aria-label={t(language, "attachDocument")}
            title={t(language, "attachDocument")}
          >
            <Paperclip className="h-5 w-5" />
          </Button>
          {voiceSupported && (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="px-3"
              disabled={busy}
              onClick={recorder.start}
              aria-label={t(language, "recordVoice")}
              title={t(language, "recordVoice")}
            >
              {transcribeMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className="h-5 w-5" />}
            </Button>
          )}
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={(e) => {
              const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
              if (file) {
                e.preventDefault();
                attachImage(file);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            dir={input ? (isArabicText(input) ? "rtl" : "ltr") : language === "ar" ? "rtl" : "ltr"}
            placeholder={transcribeMutation.isPending ? t(language, "transcribing") : t(language, "askPlaceholder")}
            className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-[#1E293B] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <Button type="submit" size="lg" disabled={!canSend}>
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">{t(language, "send")}</span>
          </Button>
        </div>
      )}
    </form>
  );
}
