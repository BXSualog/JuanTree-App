import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { MessagesInbox } from "../../../../components/messages/MessagesInbox";
import { useAuth } from "../../../../contexts/AuthContext";
import { api, type ApiMessageThread } from "../../../../lib/api";

export default function StewardMessagesScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [threads, setThreads] = useState<ApiMessageThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadThreads = useCallback(async () => {
    if (!accessToken) return;
    const data = await api.getStewardMessageThreads(accessToken);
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

  return (
    <MessagesInbox
      threads={threads}
      loading={loading}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      subtitle="Conversations with your co-planters"
      profileRoute="/(app)/steward/profile"
      showActivePlotsFilter={false}
      onThreadPress={(thread) => router.push(`/(app)/steward/messages/${thread.id}`)}
    />
  );
}
