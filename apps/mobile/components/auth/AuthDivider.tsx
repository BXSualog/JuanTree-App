import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../constants/theme";

export function AuthDivider() {
  return (
    <View style={styles.row}>
      <View style={styles.line} />
      <Text style={styles.text}>OR</Text>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 18,
    gap: 12,
  },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  text: { fontSize: 12, color: colors.textMuted, fontWeight: "600" },
});
