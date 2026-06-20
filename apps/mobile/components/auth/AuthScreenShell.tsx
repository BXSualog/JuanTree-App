import { LinearGradient } from "expo-linear-gradient";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthNatureDecor } from "./AuthNatureDecor";
import { AuthWaveHeader } from "./AuthWaveHeader";
import { authTheme } from "./authTheme";
import { FadeInView } from "./FadeInView";

interface AuthScreenShellProps {
  children: React.ReactNode;
  footer?: React.ReactNode;
  title?: string;
  subtitle?: string;
}

export function AuthScreenShell({ children, footer, title, subtitle }: AuthScreenShellProps) {
  const insets = useSafeAreaInsets();
  const scrollBottomPad = Math.max(insets.bottom, 16) + 96;

  return (
    <View style={styles.root}>
      <View style={styles.backdrop} pointerEvents="none">
        <LinearGradient
          colors={[...authTheme.bodyGradient]}
          locations={[...authTheme.bodyGradientLocations]}
          style={StyleSheet.absoluteFill}
        />
        <AuthNatureDecor />
      </View>

      <AuthWaveHeader bodyColor={authTheme.bodyBase} topInset={insets.top} />

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: footer ? scrollBottomPad + 56 : scrollBottomPad },
          ]}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical
          nestedScrollEnabled
        >
          <View style={styles.body}>
            {title ? (
              <FadeInView delay={100} variant="fadeDown">
                <View style={styles.titleWrap}>
                  <View style={styles.titleDotLeft} />
                  <Text style={styles.title}>{title}</Text>
                  <View style={styles.titleDotRight} />
                </View>
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </FadeInView>
            ) : null}

            {children}

            {footer ? (
              <View style={styles.footerInScroll}>
                <FadeInView delay={300} variant="fade">
                  {footer}
                </FadeInView>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: authTheme.bodyBase,
  },
  flex: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  content: {
    flex: 1,
    zIndex: 2,
  },
  scroll: {
    paddingHorizontal: 28,
    paddingTop: 28,
  },
  body: {},
  titleWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginBottom: 8,
  },
  titleDotLeft: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#95D5B2",
  },
  titleDotRight: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#74C69D",
  },
  title: {
    textAlign: "center",
    fontSize: 28,
    fontWeight: "800",
    color: authTheme.titleAccent,
    letterSpacing: 0.2,
  },
  subtitle: {
    textAlign: "center",
    fontSize: 14,
    color: authTheme.subtitle,
    lineHeight: 21,
    marginBottom: 28,
    paddingHorizontal: 8,
  },
  footerInScroll: {
    marginTop: 28,
    paddingTop: 8,
  },
});
