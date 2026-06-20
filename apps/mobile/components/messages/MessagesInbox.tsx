import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, layout } from "../../constants/theme";
import { ScreenHeader } from "../ScreenHeader";
import { MessageFilterChips } from "./MessageFilterChips";
import { MessageSearchBar } from "./MessageSearchBar";
import { ThreadCard } from "./ThreadCard";
import type { ApiMessageThread, MessageFilter } from "./types";

interface MessagesInboxProps {
  threads: ApiMessageThread[];
  loading: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  onThreadPress: (thread: ApiMessageThread) => void;
  subtitle?: string;
  profileRoute?: "/(app)/investor/profile" | "/(app)/steward/profile";
  showActivePlotsFilter?: boolean;
}

function filterThreads(
  threads: ApiMessageThread[],
  query: string,
  filter: MessageFilter,
): ApiMessageThread[] {
  const normalized = query.trim().toLowerCase();

  return threads.filter((thread) => {
    if (filter === "unread" && thread.unreadCount === 0) return false;
    if (filter === "active" && !thread.plotActive) return false;
    if (!normalized) return true;

    return (
      thread.plot.toLowerCase().includes(normalized) ||
      thread.name.toLowerCase().includes(normalized) ||
      thread.preview.toLowerCase().includes(normalized)
    );
  });
}

export function MessagesInbox({
  threads,
  loading,
  refreshing = false,
  onRefresh,
  onThreadPress,
  subtitle = "Your steward conversations",
  profileRoute = "/(app)/investor/profile",
  showActivePlotsFilter = true,
}: MessagesInboxProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MessageFilter>("all");

  const visibleThreads = useMemo(
    () => filterThreads(threads, query, filter),
    [threads, query, filter],
  );

  return (
    <View style={styles.safe}>
      <ScreenHeader title="Messages" subtitle={subtitle} profileRoute={profileRoute} />
      <View style={styles.filterBlock}>
        <MessageSearchBar value={query} onChangeText={setQuery} />
        <MessageFilterChips
          value={filter}
          onChange={setFilter}
          showActivePlots={showActivePlotsFilter}
        />
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={visibleThreads}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={[
            styles.listContent,
            visibleThreads.length === 0 && styles.listEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="chatbubbles-outline" size={40} color={colors.sage} />
              <Text style={styles.emptyTitle}>No conversations found</Text>
              <Text style={styles.emptyText}>
                {filter !== "all" || query
                  ? "Try a different search or filter."
                  : "Messages about your plots will appear here."}
              </Text>
            </View>
          }
          renderItem={({ item }) => <ThreadCard thread={item} onPress={() => onThreadPress(item)} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  filterBlock: {
    paddingHorizontal: layout.screenPaddingX,
    gap: 14,
    paddingBottom: 8,
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.screenPaddingBottom,
    paddingTop: 8,
  },
  listEmpty: {
    flexGrow: 1,
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 10,
    minHeight: 280,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.text,
  },
  emptyText: {
    textAlign: "center",
    color: colors.textMuted,
    lineHeight: 21,
  },
});
