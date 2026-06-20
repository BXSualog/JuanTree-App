import { RefreshControl, ScrollView, StyleSheet, View, type RefreshControlProps, type ViewStyle } from "react-native";
import { ScreenHeader, type ScreenHeaderProps } from "./ScreenHeader";
import { colors, layout } from "../constants/theme";

interface ScreenLayoutProps extends ScreenHeaderProps {
  children: React.ReactNode;
  scrollable?: boolean;
  contentStyle?: ViewStyle;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}

export function ScreenLayout({
  children,
  scrollable = false,
  contentStyle,
  refreshControl,
  ...headerProps
}: ScreenLayoutProps) {
  return (
    <View style={styles.safe}>
      <ScreenHeader {...headerProps} />
      {scrollable ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, contentStyle]}
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, styles.content, contentStyle]}>{children}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.screenPaddingBottom,
  },
});
