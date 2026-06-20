import { useLocalSearchParams } from "expo-router";
import { ChatScreen } from "../../../../components/messages/ChatScreen";

export default function StewardChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!id) return null;
  return <ChatScreen conversationId={id} />;
}
