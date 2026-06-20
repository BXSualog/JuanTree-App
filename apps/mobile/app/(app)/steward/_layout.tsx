import { useEffect, useState } from "react";
import { Redirect, Tabs } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { colors } from "../../../constants/theme";
import { TabBarIcon } from "../../../components/TabBarIcon";
import { useAuth } from "../../../contexts/AuthContext";
import { api } from "../../../lib/api";
import { getRoleHomeHref } from "../../../lib/roleRouting";

function useUnreadMessageCount(): number {
  const { accessToken } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!accessToken) {
      setCount(0);
      return;
    }
    let active = true;
    const load = () => {
      api
        .getStewardMessageThreads(accessToken)
        .then((data) => {
          if (!active) return;
          setCount(data.threads.reduce((sum, t) => sum + (t.unreadCount ?? 0), 0));
        })
        .catch(() => {
          if (active) setCount(0);
        });
    };
    load();
    const interval = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [accessToken]);

  return count;
}

export default function StewardTabsLayout() {
  const { user, isLoading } = useAuth();
  const unreadMessages = useUnreadMessageCount();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)" />;
  }

  if (user.role !== "STEWARD") {
    return (
      <Redirect href={getRoleHomeHref(user.role) as Parameters<typeof Redirect>[0]["href"]} />
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 64,
          paddingTop: 4,
          paddingBottom: 10,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginTop: 0,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size, focused }) => (
            <TabBarIcon focused={focused} color={color} size={size} outlineName="home-outline" filledName="home" />
          ),
        }}
      />
      <Tabs.Screen
        name="field"
        options={{
          title: "Field",
          tabBarIcon: ({ color, size, focused }) => (
            <TabBarIcon
              focused={focused}
              color={color}
              size={size}
              outlineName="clipboard-outline"
              filledName="clipboard"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          title: "Tools",
          tabBarIcon: ({ color, size, focused }) => (
            <TabBarIcon
              focused={focused}
              color={color}
              size={size}
              outlineName="construct-outline"
              filledName="construct"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: "Map",
          tabBarIcon: ({ color, size, focused }) => (
            <TabBarIcon focused={focused} color={color} size={size} outlineName="map-outline" filledName="map" />
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: "Messages",
          tabBarBadge: unreadMessages > 0 ? (unreadMessages > 9 ? "9+" : unreadMessages) : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.atRisk,
            color: "#fff",
            fontSize: 10,
            fontWeight: "700",
          },
          tabBarIcon: ({ color, size, focused }) => (
            <TabBarIcon
              focused={focused}
              color={color}
              size={size}
              outlineName="chatbubble-outline"
              filledName="chatbubble"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="add-tree"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="trees"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="visits"
        options={{ href: null }}
      />
    </Tabs>
  );
}
