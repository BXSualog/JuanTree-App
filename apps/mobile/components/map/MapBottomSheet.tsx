import { useEffect, useRef, useState, type ComponentProps } from "react";
import {
  Animated,
  Dimensions,
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { openTreeScan } from "../../lib/plantDoctorRoutes";
import { Ionicons } from "@expo/vector-icons";
import { shadows } from "../../constants/shadows";
import { colors, radii } from "../../constants/theme";
import type { MapSelection, TreeHealthStatus } from "./types";
import { getStatusColor } from "./utils";
import type { MapViewerRole } from "./MapExplorer";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

interface MapBottomSheetProps {
  selection: MapSelection | null;
  onClose: () => void;
  viewerRole?: MapViewerRole;
  plotConversationIds?: Record<string, string>;
  onStartConversation?: (plotId: string) => void;
}

const SCREEN_HEIGHT = Dimensions.get("window").height;
const COLLAPSED_HEIGHT = 270;
const EXPANDED_HEIGHT = Math.min(SCREEN_HEIGHT * 0.70, 560);

function getStatusLabel(status: TreeHealthStatus): string {
  switch (status) {
    case "HEALTHY":
      return "Healthy";
    case "MONITORING":
      return "Due Care";
    case "AT_RISK":
      return "Intensive Care";
    case "DEAD":
      return "No Longer Active";
  }
}

function soilMoisturePercent(level: number | null | undefined): string | null {
  if (level == null) return null;
  return `${level * 20}%`;
}


export function MapBottomSheet({
  selection,
  onClose,
  viewerRole = "investor",
  plotConversationIds = {},
  onStartConversation,
}: MapBottomSheetProps) {
  const [expanded, setExpanded] = useState(false);
  const heightAnim = useRef(new Animated.Value(COLLAPSED_HEIGHT)).current;
  const dragStart = useRef(COLLAPSED_HEIGHT);

  useEffect(() => {
    if (!selection) return;
    setExpanded(false);
    heightAnim.setValue(0);
    Animated.spring(heightAnim, {
      toValue: COLLAPSED_HEIGHT,
      useNativeDriver: false,
      bounciness: 6,
      speed: 14,
    }).start();
  }, [selection, heightAnim]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: () => {
        heightAnim.stopAnimation((value) => {
          dragStart.current = typeof value === "number" ? value : COLLAPSED_HEIGHT;
        });
      },
      onPanResponderMove: (_, gesture) => {
        const nextHeight = Math.min(
          EXPANDED_HEIGHT,
          Math.max(0, dragStart.current - gesture.dy),
        );
        heightAnim.setValue(nextHeight);
      },
      onPanResponderRelease: (_, gesture) => {
        // Dragging down: positive dy, positive vy
        if (gesture.dy > 60 || gesture.vy > 0.3) {
          dismiss();
          return;
        }
        heightAnim.stopAnimation((value) => {
          const current = typeof value === "number" ? value : COLLAPSED_HEIGHT;
          const midpoint = (COLLAPSED_HEIGHT + EXPANDED_HEIGHT) / 2;
          const shouldExpand = gesture.vy < -0.4 || current > midpoint;
          snapTo(shouldExpand);
        });
      },
    }),
  ).current;

  function dismiss() {
    Animated.timing(heightAnim, {
      toValue: 0,
      duration: 220,
      useNativeDriver: false,
    }).start(() => onClose());
  }

  function snapTo(expand: boolean) {
    setExpanded(expand);
    Animated.spring(heightAnim, {
      toValue: expand ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT,
      useNativeDriver: false,
      bounciness: 0,
    }).start();
  }

  if (!selection) return null;

  const isSteward = viewerRole === "steward";
  const plotId =
    selection.type === "tree" ? selection.tree.plotId : selection.area.id;
  const conversationId = plotConversationIds[plotId];

  function logVisit() {
    onClose();
    if (selection?.type === "tree") {
      router.push({
        pathname: "/(app)/quick-visit",
        params: { plotId: selection.tree.plotId, treeId: selection.tree.id },
      });
    } else if (selection?.type === "area") {
      router.push({
        pathname: "/(app)/quick-visit",
        params: { plotId: selection.area.id },
      });
    }
  }

  function measureTree() {
    if (selection?.type !== "tree") return;
    onClose();
    router.push({
      pathname: "/(app)/measure-tree",
      params: { treeId: selection.tree.id, plotId: selection.tree.plotId, tag: selection.tree.tag },
    });
  }

  function scanTree() {
    if (selection?.type !== "tree") return;
    onClose();
    openTreeScan({ treeId: selection.tree.id, treeTag: selection.tree.tag, plotId: selection.tree.plotId });
  }

  function openField() {
    onClose();
    router.push({
      pathname: "/(app)/steward/field",
      params: { plotId },
    });
  }

  async function messageInvestor() {
    onClose();
    if (conversationId) {
      router.push(`/(app)/steward/messages/${conversationId}`);
    }
  }

  function messageSteward() {
    onClose();
    if (conversationId) {
      router.push(`/(app)/investor/messages/${conversationId}`);
      return;
    }
    onStartConversation?.(plotId);
  }

  return (
    <Animated.View style={[styles.sheet, { height: heightAnim }]}>
      {/* Drag handle */}
      <View {...panResponder.panHandlers} style={styles.handleZone}>
        <View style={styles.handle} />
      </View>

      {selection.type === "tree" ? (
        <ScrollView
          scrollEnabled={expanded}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header: species, tag, status, photo */}
          <View style={styles.treeHeader}>
            <View style={styles.treeHeaderLeft}>
              <Text style={styles.speciesName} numberOfLines={2}>
                {selection.tree.species}
              </Text>
              <View style={styles.tagBadge}>
                <Text style={styles.tagText}>{selection.tree.tag}</Text>
              </View>
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: getStatusColor(selection.tree.status) },
                  ]}
                />
                <Text style={styles.statusLabel}>
                  {getStatusLabel(selection.tree.status)}
                </Text>
              </View>
            </View>

            {selection.tree.photoUrl ? (
              <Image
                source={{ uri: selection.tree.photoUrl }}
                style={styles.treePhoto}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.treePhotoPlaceholder}>
                <Ionicons name="leaf" size={28} color={colors.primary} />
              </View>
            )}
          </View>

          {/* Stat circles */}
          <View style={styles.statRow}>
            <StatCircle
              icon="arrow-up-outline"
              label="HEIGHT"
              value={selection.tree.height ?? "—"}
            />
            <StatCircle
              icon="time-outline"
              label="AGE"
              value={selection.tree.ageMonths != null ? `${selection.tree.ageMonths} mo` : "—"}
            />
            <StatCircle
              icon="water-outline"
              label="SOIL MOIST."
              value={soilMoisturePercent(selection.tree.soilMoisture) ?? "—"}
            />
          </View>

          {/* Analysis section (expanded only) */}
          {expanded && (
            <View style={styles.analysisCard}>
              <View style={styles.analysisHeader}>
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color={colors.primary}
                />
                <Text style={styles.analysisTitle}>Current Analysis</Text>
              </View>
              <Text style={styles.analysisBody}>
                {selection.tree.status === "HEALTHY" &&
                  (isSteward
                    ? "This tree is in excellent condition. Log a routine visit or update measurements when due."
                    : "This tree is in excellent condition. Regular monitoring is still recommended to track growth progress.")}
                {selection.tree.status === "MONITORING" &&
                  (isSteward
                    ? "Hydration levels may be below optimal. Schedule a field visit and notify the plot co-planter if conditions persist."
                    : "Hydration levels have dropped below optimal range. A steward visit has been scheduled to assess soil conditions.")}
                {selection.tree.status === "AT_RISK" &&
                  (isSteward
                    ? "This tree shows signs of stress. Log a visit, update health status, and message the co-planter with your assessment."
                    : "This tree shows signs of stress and requires immediate attention. Contact your assigned steward.")}
                {selection.tree.status === "DEAD" &&
                  "This tree has been marked inactive. Replacement planting may be scheduled by the admin."}
              </Text>
              <View style={styles.coordRow}>
                <Ionicons name="location-outline" size={13} color={colors.textMuted} />
                <Text style={styles.coordText}>
                  {selection.tree.lat.toFixed(5)}, {selection.tree.lng.toFixed(5)}
                </Text>
              </View>
            </View>
          )}

          {!expanded && (
            <Text style={styles.dragHint}>Drag up for full tree analysis</Text>
          )}

          {isSteward ? (
            <View style={styles.actionRow}>
              <SheetAction label="Log visit" icon="clipboard-outline" onPress={logVisit} primary />
              {selection.type === "tree" ? (
                <>
                  <SheetAction label="Dr Juan" icon="medkit-outline" onPress={scanTree} />
                  <SheetAction label="Measure" icon="resize-outline" onPress={measureTree} />
                </>
              ) : null}
              <SheetAction label="Field tab" icon="map-outline" onPress={openField} />
              {conversationId ? (
                <SheetAction label="Message" icon="chatbubble-outline" onPress={messageInvestor} />
              ) : null}
            </View>
          ) : (
            <View style={styles.actionRow}>
              {selection.type === "tree" ? (
                <SheetAction label="Dr Juan scan" icon="medkit-outline" onPress={scanTree} primary />
              ) : null}
              <SheetAction
                label="Message"
                icon="chatbubble-outline"
                onPress={messageSteward}
                primary={selection.type !== "tree"}
              />
            </View>
          )}
        </ScrollView>
      ) : (
        /* Area / Plot view */
        <ScrollView
          scrollEnabled={expanded}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.areaHeader}>
            <View style={styles.areaIconWrap}>
              <Ionicons name="map-outline" size={22} color={colors.primaryDark} />
            </View>
            <View style={styles.areaHeaderText}>
              <Text style={styles.areaEyebrow}>PLOT OVERVIEW</Text>
              <Text style={styles.areaTitle}>{selection.area.name}</Text>
              <Text style={styles.areaMeta}>
                {selection.area.hectares.toFixed(2)} ha · {selection.area.treeCount} trees
              </Text>
            </View>
          </View>

          <View style={styles.statRow}>
            <StatCircle
              icon="checkmark-circle-outline"
              label="HEALTHY"
              value={String(selection.area.healthyCount)}
              color={colors.healthy}
            />
            <StatCircle
              icon="eye-outline"
              label="DUE CARE"
              value={String(selection.area.monitoringCount)}
              color={colors.monitoring}
            />
            <StatCircle
              icon="warning-outline"
              label="INTENSIVE CARE"
              value={String(selection.area.atRiskCount)}
              color={colors.atRisk}
            />
          </View>

          {expanded && (
            <View style={styles.analysisCard}>
              <View style={styles.analysisHeader}>
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color={colors.primary}
                />
                <Text style={styles.analysisTitle}>Plot Details</Text>
              </View>
              <DetailRow
                icon="leaf-outline"
                label="Primary species"
                value={selection.area.species ?? "Mixed native"}
              />
              <DetailRow
                icon="grid-outline"
                label="Coverage"
                value={`${selection.area.hectares.toFixed(2)} hectares in your portfolio`}
              />
            </View>
          )}

          {!expanded && (
            <Text style={styles.dragHint}>Drag up for plot breakdown</Text>
          )}

          {isSteward ? (
            <View style={styles.actionRow}>
              <SheetAction label="Log visit" icon="clipboard-outline" onPress={logVisit} primary />
              <SheetAction label="Field tab" icon="map-outline" onPress={openField} />
              {conversationId ? (
                <SheetAction label="Message" icon="chatbubble-outline" onPress={messageInvestor} />
              ) : null}
            </View>
          ) : (
            <View style={styles.actionRow}>
              <SheetAction label="Message steward" icon="chatbubble-outline" onPress={messageSteward} primary />
            </View>
          )}
        </ScrollView>
      )}
    </Animated.View>
  );
}

function StatCircle({
  icon,
  label,
  value,
  color,
}: {
  icon: IoniconName;
  label: string;
  value: string;
  color?: string;
}) {
  const iconColor = color ?? colors.primary;
  return (
    <View style={styles.statCircleWrap}>
      <View style={styles.statCircle}>
        <Ionicons name={icon} size={20} color={iconColor} />
        <Text style={[styles.statValue, color ? { color } : {}]}>{value}</Text>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function DetailRow({ icon, label, value }: { icon: IoniconName; label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={15} color={colors.primary} />
      <View style={styles.detailText}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );
}

function SheetAction({
  label,
  icon,
  onPress,
  primary = false,
}: {
  label: string;
  icon: IoniconName;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionBtn,
        primary && styles.actionBtnPrimary,
        pressed && { opacity: 0.85 },
      ]}
      onPress={onPress}
    >
      <Ionicons name={icon} size={16} color={primary ? colors.surface : colors.primary} />
      <Text style={[styles.actionBtnText, primary && styles.actionBtnTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    backgroundColor: colors.inputBg,
    overflow: "hidden",
    zIndex: 20,
    ...shadows.card,
  },
  handleZone: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  handle: {
    width: 42,
    height: 5,
    borderRadius: 999,
    backgroundColor: colors.border,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 28,
    gap: 18,
  },

  /* ── Tree header ── */
  treeHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  treeHeaderLeft: {
    flex: 1,
    gap: 6,
  },
  speciesName: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.text,
    lineHeight: 30,
  },
  tagBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.mint,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.primaryDark,
    letterSpacing: 0.5,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  treePhoto: {
    width: 82,
    height: 82,
    borderRadius: 16,
    backgroundColor: colors.border,
  },
  treePhotoPlaceholder: {
    width: 82,
    height: 82,
    borderRadius: 16,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  /* ── Stat circles ── */
  statRow: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  statCircleWrap: {
    alignItems: "center",
    gap: 6,
  },
  statCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    ...shadows.card,
  },
  statValue: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textMuted,
    letterSpacing: 0.5,
  },

  /* ── Analysis card ── */
  analysisCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  analysisHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  analysisTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary,
  },
  analysisBody: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 21,
  },
  coordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  coordText: {
    fontSize: 12,
    color: colors.textMuted,
  },

  dragHint: {
    textAlign: "center",
    fontSize: 12,
    color: colors.textMuted,
  },


  /* ── Detail row (used in area expanded) ── */
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  detailText: { flex: 1 },
  detailLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  detailValue: {
    fontSize: 14,
    color: colors.text,
    marginTop: 2,
    fontWeight: "600",
  },

  /* ── Area view ── */
  areaHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  areaIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  areaHeaderText: {
    flex: 1,
    gap: 3,
  },
  areaEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    color: colors.primaryDark,
  },
  areaTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  areaMeta: {
    fontSize: 13,
    color: colors.textMuted,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionBtnPrimary: {
    backgroundColor: colors.primary,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.primary,
  },
  actionBtnTextPrimary: {
    color: colors.surface,
  },
});
