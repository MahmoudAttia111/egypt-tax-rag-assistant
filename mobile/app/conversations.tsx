import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/contexts/AppContext";
import { mobileApi } from "@/services/api";
import { palette } from "@/constants/theme";

export default function ConversationsHistoryScreen() {
  const { language, colors } = useApp();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data = [], isLoading } = useQuery({
    queryKey: ["mobile-conversations"],
    queryFn: mobileApi.listConversations,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mobileApi.deleteConversation(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["mobile-conversations"] }),
  });

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={palette.secondary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        ListEmptyComponent={
          <Text style={{ textAlign: "center", color: colors.textMuted, marginTop: 40 }}>
            {language === "ar" ? "لا توجد محادثات سابقة." : "No conversation history."}
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() =>
              router.replace({ pathname: "/(tabs)/assistant", params: { conversationId: item.id } })
            }
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }} numberOfLines={1}>
                {item.title}
              </Text>
              {item.last_message_preview && (
                <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }} numberOfLines={1}>
                  {item.last_message_preview}
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={() => deleteMutation.mutate(item.id)}>
              <Ionicons name="trash-outline" size={18} color="#E11D48" />
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
});
