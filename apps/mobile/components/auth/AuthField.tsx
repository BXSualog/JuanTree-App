import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { colors, radii } from "../../constants/theme";
import { authTheme } from "./authTheme";

interface AuthFieldProps extends TextInputProps {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  rightLabel?: string;
  onRightLabelPress?: () => void;
  isPassword?: boolean;
}

function iconPalette(icon: keyof typeof Ionicons.glyphMap) {
  if (icon.includes("mail")) return authTheme.fieldIcons.mail;
  if (icon.includes("lock")) return authTheme.fieldIcons.lock;
  if (icon.includes("person")) return authTheme.fieldIcons.person;
  if (icon.includes("shield")) return authTheme.fieldIcons.shield;
  return authTheme.fieldIcons.default;
}

export function AuthField({
  label,
  icon,
  rightLabel,
  onRightLabelPress,
  isPassword,
  ...inputProps
}: AuthFieldProps) {
  const inputRef = useRef<TextInput>(null);
  const [hidden, setHidden] = useState(Boolean(isPassword));
  const [focused, setFocused] = useState(false);
  const palette = iconPalette(icon);

  function focusInput() {
    inputRef.current?.focus();
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {rightLabel ? (
          <Pressable onPress={onRightLabelPress}>
            <Text style={styles.rightLabel}>{rightLabel}</Text>
          </Pressable>
        ) : null}
      </View>
      <View
        style={[
          styles.inputWrap,
          focused && styles.inputWrapFocused,
          { borderColor: focused ? palette.icon : "rgba(149, 213, 178, 0.55)" },
        ]}
      >
        <Pressable
          style={[styles.iconCircle, { backgroundColor: palette.bg }]}
          onPress={focusInput}
          hitSlop={6}
        >
          <Ionicons name={icon} size={17} color={palette.icon} />
        </Pressable>
        <TextInput
          {...inputProps}
          ref={inputRef}
          style={styles.input}
          placeholderTextColor="#8FAF9A"
          secureTextEntry={hidden}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
        />
        {isPassword ? (
          <Pressable onPress={() => setHidden((v) => !v)} hitSlop={8}>
            <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={18} color={palette.icon} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 18 },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  label: { fontSize: 13, fontWeight: "700", color: colors.primaryDark },
  rightLabel: { fontSize: 12, color: "#40916C", fontWeight: "600" },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.82)",
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1.5,
  },
  inputWrapFocused: {
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    color: colors.text,
    paddingVertical: 12,
  },
});
