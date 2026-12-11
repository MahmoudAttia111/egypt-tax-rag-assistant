
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import type { LocalMediaFile } from "@/types/api";

const MAX_RECORDING_MS = 120_000;

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export type MediaError = "permission" | "too_large" | "failed";

/** Records a voice question as an audio file. */
export function useVoiceRecording() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<MediaError | null>(null);

  const recordingRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoStopResolver = useRef<
    ((file: LocalMediaFile | null) => void) | null
  >(null);

  const finish = useCallback(async (): Promise<LocalMediaFile | null> => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    if (!recordingRef.current) return null;

    recordingRef.current = false;
    setIsRecording(false);

    try {
      await recorder.stop();

      await setAudioModeAsync({
        allowsRecording: false,
      });

      const uri = recorder.uri;

      return uri
        ? {
            uri,
            name: "voice-question.m4a",
            type: "audio/m4a",
          }
        : null;
    } catch {
      setError("failed");
      return null;
    }
  }, [recorder]);

  const start = useCallback(
    async (onAutoStop?: (file: LocalMediaFile | null) => void) => {
      if (recordingRef.current) return false;

      setError(null);

      try {
        const permission =
          await AudioModule.requestRecordingPermissionsAsync();

        if (!permission.granted) {
          setError("permission");
          return false;
        }

        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });

        await recorder.prepareToRecordAsync();
        recorder.record();

        recordingRef.current = true;
        setIsRecording(true);

        autoStopResolver.current = onAutoStop ?? null;

        timeoutRef.current = setTimeout(async () => {
          const file = await finish();

          const callback = autoStopResolver.current;
          autoStopResolver.current = null;

          callback?.(file);
        }, MAX_RECORDING_MS);

        return true;
      } catch {
        recordingRef.current = false;
        setIsRecording(false);
        setError("failed");

        try {
          await setAudioModeAsync({ allowsRecording: false });
        } catch {
          // Ignore audio mode cleanup errors.
        }

        return false;
      }
    },
    [recorder, finish]
  );

  /** Stops recording and returns the recorded file. */
  const stop = useCallback(async () => {
    autoStopResolver.current = null;
    return finish();
  }, [finish]);

  /** Stops recording without using the returned file. */
  const cancel = useCallback(async () => {
    autoStopResolver.current = null;
    await finish();
  }, [finish]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      if (recordingRef.current) {
        recordingRef.current = false;
        recorder.stop().catch(() => {});
      }
    };
  }, [recorder]);

  return {
    isRecording,
    error,
    start,
    stop,
    cancel,
  };
}

/** Opens the camera or photo library and returns the selected image. */
export async function pickImage(
  source: "camera" | "library"
): Promise<{ file: LocalMediaFile | null; error?: MediaError }> {
  const permission =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    return { file: null, error: "permission" };
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    quality: 0.7,
    allowsEditing: false,
  };

  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled || !result.assets?.length) {
    return { file: null };
  }

  const asset = result.assets[0];

  if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
    return { file: null, error: "too_large" };
  }

  const type = asset.mimeType || "image/jpeg";
  const ext = type.split("/")[1] || "jpg";

  return {
    file: {
      uri: asset.uri,
      name: asset.fileName || `tax-document.${ext}`,
      type,
    },
  };
}

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

const DOCUMENT_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

/** Opens the device file browser and returns the selected document. */
export async function pickDocument(): Promise<{ file: LocalMediaFile | null; error?: MediaError }> {
  const result = await DocumentPicker.getDocumentAsync({ type: DOCUMENT_TYPES, copyToCacheDirectory: true });
  if (result.canceled || !result.assets?.length) return { file: null };

  const asset = result.assets[0];
  if (asset.size && asset.size > MAX_DOCUMENT_BYTES) return { file: null, error: "too_large" };

  return {
    file: { uri: asset.uri, name: asset.name, type: asset.mimeType || "application/octet-stream" },
  };
}
