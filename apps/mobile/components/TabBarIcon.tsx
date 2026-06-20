import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View, type ColorValue } from "react-native";
import { colors } from "../constants/theme";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

interface TabBarIconProps {
  focused: boolean;
  color: ColorValue;
  size: number;
  outlineName: IoniconName;
  filledName: IoniconName;
}

export function TabBarIcon({ focused, color, size, outlineName, filledName }: TabBarIconProps) {
  return (
    <View style={[styles.wrap, focused && styles.wrapActive]}>
      <Ionicons name={focused ? filledName : outlineName} size={focused ? size + 1 : size} color={color} />
      {focused ? <View style={styles.dot} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 52,
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 10,
  },
  wrapActive: {
    backgroundColor: colors.mintSoft,
  },
  dot: {
    position: "absolute",
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
});
