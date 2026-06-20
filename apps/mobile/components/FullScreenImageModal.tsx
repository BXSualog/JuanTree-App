import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type FullScreenImageModalProps = {
  visible: boolean;
  source: ImageSourcePropType;
  label?: string;
  onClose: () => void;
};

export function FullScreenImageModal({
  visible,
  source,
  label,
  onClose,
}: FullScreenImageModalProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <View style={[styles.toolbar, { paddingTop: insets.top + 8 }]}>
          <Pressable
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close full screen image"
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </Pressable>
          {label ? <Text style={styles.label}>{label}</Text> : <View style={styles.labelSpacer} />}
        </View>

        <Pressable
          style={styles.imageStage}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={label ? `Close ${label}` : "Close full screen image"}
        >
          <Image source={source} style={styles.image} resizeMode="contain" />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 20, 0.96)",
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 12,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: "rgba(255,255,255,0.92)",
  },
  labelSpacer: {
    flex: 1,
  },
  imageStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingBottom: 24,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  pressed: {
    opacity: 0.85,
  },
});
