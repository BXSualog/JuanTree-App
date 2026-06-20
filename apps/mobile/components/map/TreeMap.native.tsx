import { useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { buildLeafletHtml } from "./buildLeafletHtml";
import type { MapClickMessage, TreeMapProps } from "./types";

export default function TreeMap({
  trees,
  areas = [],
  viewMode = "tree",
  onSelect,
  initialCenter,
  initialZoom = 15,
  compact = false,
  placementMode = false,
  placementPin = null,
  onMapPress,
}: TreeMapProps) {
  const treesRef = useRef(trees);
  const areasRef = useRef(areas);
  treesRef.current = trees;
  areasRef.current = areas;

  const html = useMemo(
    () =>
      buildLeafletHtml(trees, initialCenter, initialZoom, compact, viewMode, areas, {
        placementMode,
        placementPin,
      }),
    [trees, areas, initialCenter, initialZoom, compact, viewMode, placementMode, placementPin],
  );

  function handleMessage(event: WebViewMessageEvent) {
    try {
      const message = JSON.parse(event.nativeEvent.data) as MapClickMessage;
      if (message.type === "map") {
        onMapPress?.({ lat: message.lat, lng: message.lng });
        return;
      }
      if (!onSelect) return;
      if (message.type === "tree") {
        const tree = treesRef.current.find((item) => item.id === message.id);
        if (tree) onSelect({ type: "tree", tree });
      } else if (message.type === "area") {
        const area = areasRef.current.find((item) => item.id === message.id);
        if (area) onSelect({ type: "area", area });
      }
    } catch {
      // ignore malformed messages
    }
  }

  const pinKey = placementPin ? `${placementPin.lat}-${placementPin.lng}` : "none";

  return (
    <View style={styles.container}>
      <WebView
        key={`${viewMode}-${trees.length}-${areas.length}-${placementMode}-${pinKey}`}
        originWhitelist={["*"]}
        source={{ html }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        setSupportMultipleWindows={false}
        onMessage={handleMessage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
