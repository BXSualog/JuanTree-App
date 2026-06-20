import { useLocalSearchParams } from "expo-router";
import { ChatScreen } from "../../../../components/messages/ChatScreen";

export default function InvestorChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!id) return null;
  return <ChatScreen conversationId={id} />;
}
