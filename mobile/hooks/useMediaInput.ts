import { useCallback, useEffect, useRef, useState } from "react";
import { Audio } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import type { LocalMediaFile } from "@/types/api";

const MAX_RECORDING_MS = 120_000;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export type MediaError = "permission" | "too_large" | "failed";

/** Records a voice question as an .m4a file (accepted by the backend's Whisper endpoint). */
export function useVoiceRecording() {
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<MediaError | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoStopResolver = useRef<((f: LocalMediaFile | null) => void) | null>(null);

  const finish = useCallback(async (): Promise<LocalMediaFile | null> => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    const recording = recordingRef.current;
    recordingRef.current = null;
    setIsRecording(false);
    if (!recording) return null;
    try {
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recording.getURI();
      return uri ? { uri, name: "voice-question.m4a", type: "audio/m4a" } : null;
    } catch {
      setError("failed");
      return null;
    }
  }, []);

  const start = useCallback(
    async (onAutoStop?: (file: LocalMediaFile | null) => void) => {
      setError(null);
      try {
        const perm = await Audio.requestPermissionsAsync();
        if (!perm.granted) {
          setError("permission");
          return false;
        }
        await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
        const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
        recordingRef.current = recording;
        setIsRecording(true);
        autoStopResolver.current = onAutoStop ?? null;
        timeoutRef.current = setTimeout(async () => {
          const file = await finish();
          autoStopResolver.current?.(file);
        }, MAX_RECORDING_MS);
        return true;
      } catch {
        setError("failed");
        return false;
      }
    },
    [finish]
  );

  /** Stops recording and discards the audio. */
  const cancel = useCallback(async () => {
    await finish();
  }, [finish]);

  useEffect(() => () => {
    if (recordingRef.current) recordingRef.current.stopAndUnloadAsync().catch(() => {});
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  return { isRecording, error, start, stop: finish, cancel };
}

/** Opens the camera or photo library and returns the chosen image. */
export async function pickImage(source: "camera" | "library"): Promise<{ file: LocalMediaFile | null; error?: MediaError }> {
  const perm =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { file: null, error: "permission" };

  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.7, allowsEditing: false };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.length) return { file: null };

  const asset = result.assets[0];
  if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) return { file: null, error: "too_large" };
  const type = asset.mimeType || "image/jpeg";
  const ext = type.split("/")[1] || "jpg";
  return { file: { uri: asset.uri, name: asset.fileName || `tax-document.${ext}`, type } };
}
