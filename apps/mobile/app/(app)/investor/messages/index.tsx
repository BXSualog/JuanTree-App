import { useCallback, useEffect, useState } from "react";
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MessagesInbox } from "../../../../components/messages/MessagesInbox";
import { colors } from "../../../../constants/theme";
import { useAuth } from "../../../../contexts/AuthContext";
import { api, type ApiMessageThread } from "../../../../lib/api";

export default function InvestorMessagesScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [threads, setThreads] = useState<ApiMessageThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState(false);

  const loadThreads = useCallback(async () => {
    if (!accessToken) return;
    const data = await api.getMessageThreads(accessToken);
    setThreads(data.threads);
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    loadThreads()
      .catch(() => setThreads([]))
      .finally(() => setLoading(false));
  }, [accessToken, loadThreads]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await loadThreads();
    } catch {
      setThreads([]);
    } finally {
      setRefreshing(false);
    }
  }

  async function startChatWithPlot(plotId: string, plotName: string) {
    if (!accessToken) return;
    setStarting(true);
    try {
      const { conversationId } = await api.startConversation(accessToken, plotId);
      await loadThreads();
      router.push(`/(app)/investor/messages/${conversationId}`);
    } catch (error) {
      Alert.alert(
        `Could not message ${plotName}`,
        error instanceof Error ? error.message : "Try again later.",
      );
    } finally {
      setStarting(false);
    }
  }

  async function handleStartChat() {
    if (!accessToken) return;
    try {
      const portfolio = await api.getPortfolio(accessToken);
      const plots = portfolio.investments.map((inv) => ({
        id: inv.plot.id,
        name: inv.plot.name,
      }));
      if (plots.length === 0) {
        Alert.alert("No plots yet", "Invest in a plot first, then you can message its steward.");
        return;
      }

      if (Platform.OS === "ios") {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            options: [...plots.map((p) => p.name), "Cancel"],
            cancelButtonIndex: plots.length,
            title: "Message steward for which plot?",
          },
          (index) => {
            if (index == null || index >= plots.length) return;
            void startChatWithPlot(plots[index].id, plots[index].name);
          },
        );
        return;
      }

      Alert.alert(
        "Start a conversation",
        "Choose a plot to message its steward",
        [
          ...plots.map((plot) => ({
            text: plot.name,
            onPress: () => void startChatWithPlot(plot.id, plot.name),
          })),
          { text: "Cancel", style: "cancel" as const },
        ],
      );
    } catch (error) {
      Alert.alert("Could not load plots", error instanceof Error ? error.message : "Try again.");
    }
  }

  return (
    <View style={styles.wrap}>
      <MessagesInbox
        threads={threads}
        loading={loading}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        subtitle="Conversations with your stewards"
        profileRoute="/(app)/investor/profile"
        onThreadPress={(thread) => router.push(`/(app)/investor/messages/${thread.id}`)}
        onStartChat={handleStartChat}
        emptyCtaLabel="Message a steward"
      />
      {starting ? (
        <View style={styles.startingOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.startingText}>Starting chat…</Text>
        </View>
      ) : null}
      <Pressable
        style={styles.fab}
        onPress={handleStartChat}
        accessibilityRole="button"
        accessibilityLabel="Start a new conversation"
      >
        <Ionicons name="add" size={26} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  startingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.55)",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  startingText: { fontSize: 14, fontWeight: "700", color: colors.text },
});
