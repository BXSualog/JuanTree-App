import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { colors } from "../constants/theme";

interface ScientificNameTextProps {
  name: string;
  author?: string;
  style?: TextStyle;
  centered?: boolean;
}

/** Binomial in italics; author citation below in green upright type. */
export function ScientificNameText({
  name,
  author,
  style,
  centered = false,
}: ScientificNameTextProps) {
  return (
    <View style={[styles.wrap, centered && styles.wrapCenter]}>
      <Text style={[style, styles.binomial]}>{name}</Text>
      {author ? (
        <Text style={[styles.author, centered && styles.authorCenter]}>{author}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: "flex-start",
    gap: 2,
    marginTop: 4,
  },
  wrapCenter: {
    alignSelf: "center",
    alignItems: "center",
  },
  binomial: {
    fontStyle: "italic",
  },
  author: {
    fontSize: 11,
    fontWeight: "600",
    fontStyle: "normal",
    color: colors.primaryLight,
    lineHeight: 15,
  },
  authorCenter: {
    textAlign: "center",
  },
});
