import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/contexts/AppContext";
import { mobileApi } from "@/services/api";
import { palette } from "@/constants/theme";
import { StatusPill } from "@/components/StatusPill";

export default function MobileLawsScreen() {
  const { language, colors } = useApp();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["mobile-articles", search, statusFilter],
    queryFn: () =>
      mobileApi.searchArticles({
        q: search || undefined,
        effective_status: statusFilter || undefined,
        page_size: 40,
      }),
  });

  const filters = [
    { key: "", label: language === "ar" ? "الكل" : "All" },
    { key: "active", label: language === "ar" ? "ساري" : "Active" },
    { key: "expired", label: language === "ar" ? "منتهي" : "Expired" },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.searchArea, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={[styles.searchBox, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            value={search}
            onChangeText={setSearch}
            placeholder={language === "ar" ? "ابحث في المواد والقوانين..." : "Search articles & laws..."}
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.filterRow}>
          {filters.map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setStatusFilter(f.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: statusFilter === f.key ? palette.primary : colors.surfaceMuted,
                },
              ]}
            >
              <Text style={{ color: statusFilter === f.key ? "#FFFFFF" : colors.text, fontSize: 12, fontWeight: "700" }}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.secondary} />
        </View>
      ) : (
        <FlatList
          data={data?.items || []}
          keyExtractor={(item) => item.id}
          refreshing={isRefetching}
          onRefresh={refetch}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => router.push({ pathname: "/article/[id]", params: { id: item.id } })}
            >
              <View style={styles.cardTop}>
                <Text style={{ color: palette.secondary, fontWeight: "800", fontSize: 13 }}>
                  {item.number} — {item.article}
                </Text>
                <StatusPill status={item.status} language={language} />
              </View>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={[styles.excerpt, { color: colors.textMuted }]} numberOfLines={3}>
                {item.text}
              </Text>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  searchArea: { padding: 12, borderBottomWidth: 1, gap: 10 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filterRow: { flexDirection: "row", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 6 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 13, fontWeight: "700" },
  excerpt: { fontSize: 12, lineHeight: 18, textAlign: "right" },
});
