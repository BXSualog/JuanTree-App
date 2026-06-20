import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "../../components/ScreenHeader";
import { TreeLookupResultCard } from "../../components/TreeLookupResultCard";
import { shadows } from "../../constants/shadows";
import { colors, layout, radii } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { api, type ApiTree } from "../../lib/api";
import {
  filterTreesByQuery,
  findExactTreeByQuery,
  findTreeFromScanPayload,
  normalizeTreeTagInput,
  parseTreeTagFromScanPayload,
} from "../../lib/treeTagSearch";

type LookupMode = "search" | "scan";

const RECENT_LIMIT = 5;

const SUGGESTION_STATUS_COLORS: Record<string, { bg: string; color: string; label: string }> = {
  HEALTHY: { bg: "#E8F5E9", color: colors.healthy, label: "Healthy" },
  MONITORING: { bg: "#FBF0CE", color: colors.monitoring, label: "Monitoring" },
  AT_RISK: { bg: "#FDECEC", color: colors.atRisk, label: "At risk" },
  DEAD: { bg: "#F0F0F0", color: colors.textMuted, label: "Dead" },
};

export default function StewardTreeTagLookupScreen() {
  const { accessToken } = useAuth();
  const { scanResult: scanResultParam } = useLocalSearchParams<{ scanResult?: string }>();
  const inputRef = useRef<TextInput>(null);
  const handledScanRef = useRef<string | null>(null);
  const [mode, setMode] = useState<LookupMode>("search");
  const [query, setQuery] = useState("");
  const [trees, setTrees] = useState<ApiTree[]>([]);
  const [loadingTrees, setLoadingTrees] = useState(true);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [scanLoading, setScanLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTree, setSelectedTree] = useState<ApiTree | null>(null);
  const [recentTrees, setRecentTrees] = useState<ApiTree[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);

  const loadTrees = useCallback(async () => {
    if (!accessToken) {
      setTrees([]);
      setLoadingTrees(false);
      return;
    }

    try {
      const data = await api.getStewardTrees(accessToken);
      setTrees(data.trees);
    } catch {
      setTrees([]);
    } finally {
      setLoadingTrees(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      setLoadingTrees(true);
      loadTrees();
      if (mode === "search") {
        const timer = setTimeout(() => inputRef.current?.focus(), 120);
        return () => clearTimeout(timer);
      }
      return undefined;
    }, [loadTrees, mode]),
  );

  const normalizedPreview = useMemo(() => normalizeTreeTagInput(query), [query]);
  const suggestions = useMemo(() => filterTreesByQuery(trees, query), [trees, query]);
  const showNormalizedHint =
    query.trim().length > 0 &&
    normalizedPreview.length > 0 &&
    normalizedPreview !== query.trim().toUpperCase();

  function rememberTree(tree: ApiTree) {
    setRecentTrees((prev) => [tree, ...prev.filter((item) => item.id !== tree.id)].slice(0, RECENT_LIMIT));
  }

  function selectTree(tree: ApiTree) {
    setSelectedTree(tree);
    setQuery(tree.tag);
    setError(null);
    rememberTree(tree);
    inputRef.current?.blur();
  }

  async function upsertTree(tree: ApiTree) {
    setTrees((prev) => {
      const exists = prev.some((item) => item.id === tree.id);
      return exists ? prev : [...prev, tree].sort((a, b) => a.tag.localeCompare(b.tag));
    });
  }

  async function resolveTreeFromQuery() {
    if (!accessToken) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setError("Enter a tree tag, species, or plot to search.");
      setSelectedTree(null);
      return;
    }

    const localMatch = findExactTreeByQuery(trees, trimmed);
    if (localMatch) {
      selectTree(localMatch);
      return;
    }

    if (suggestions.length === 1) {
      selectTree(suggestions[0]);
      return;
    }

    if (suggestions.length > 1) {
      setError("Multiple matches — pick a tree from the list.");
      return;
    }

    setLookupLoading(true);
    setError(null);
    setSelectedTree(null);
    try {
      const result = await api.lookupStewardTreeByTag(accessToken, trimmed);
      selectTree(result.tree);
      await upsertTree(result.tree);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tree not found on your assigned plots.");
    } finally {
      setLookupLoading(false);
    }
  }

  const resolveTreeFromScan = useCallback(
    async (raw: string) => {
      if (!accessToken) return;

      const payload = parseTreeTagFromScanPayload(raw);
      if (!payload) {
        setError("Unrecognized QR code.");
        return;
      }

      setScanLoading(true);
      setError(null);

      try {
        const localMatch = findTreeFromScanPayload(trees, payload);
        if (localMatch) {
          selectTree(localMatch);
          return;
        }

        if (payload.tag) {
          const result = await api.lookupStewardTreeByTag(accessToken, payload.tag);
          selectTree(result.tree);
          await upsertTree(result.tree);
          return;
        }

        setError("Tree not found on your assigned plots.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Tree not found on your assigned plots.");
      } finally {
        setScanLoading(false);
      }
    },
    [accessToken, trees],
  );

  useEffect(() => {
    const raw = scanResultParam;
    const data = typeof raw === "string" ? raw.trim() : "";
    if (!data || handledScanRef.current === data) return;

    handledScanRef.current = data;
    setMode("scan");
    void resolveTreeFromScan(data);
  }, [scanResultParam, resolveTreeFromScan]);

  function handleQueryChange(value: string) {
    setQuery(value);
    setError(null);
    if (!value.trim()) {
      setSelectedTree(null);
    }
  }

  function clearSelection() {
    setSelectedTree(null);
    setQuery("");
    setError(null);
  }

  function openQuickVisit() {
    if (!selectedTree) return;
    router.push({
      pathname: "/(app)/quick-visit",
      params: { plotId: selectedTree.plotId, treeId: selectedTree.id, tag: selectedTree.tag },
    });
  }

  function openOnMap() {
    if (!selectedTree) return;
    router.push({
      pathname: "/(app)/steward/map",
      params: { plotId: selectedTree.plotId, treeId: selectedTree.id },
    });
  }

  function openScanner() {
    setMode("scan");
    setError(null);
    inputRef.current?.blur();
    router.push("/(app)/tree-tag-scan");
  }

  const showSuggestions = mode === "search" && query.trim().length > 0;
  const showEmptySuggestions = showSuggestions && !lookupLoading && suggestions.length === 0;
  const showSearchIdle = mode === "search" && !query.trim() && !selectedTree;
  const browseTrees = useMemo(
    () => [...trees].sort((a, b) => a.tag.localeCompare(b.tag)).slice(0, 8),
    [trees],
  );

  const modeToggle = (
    <View style={styles.modeTrack}>
      <Pressable
        style={({ pressed }) => [
          styles.modeChip,
          mode === "search" && styles.modeChipActive,
          pressed && styles.pressed,
        ]}
        onPress={() => {
          setMode("search");
          setError(null);
          setTimeout(() => inputRef.current?.focus(), 120);
        }}
        accessibilityRole="button"
        accessibilityLabel="Type search"
      >
        <Ionicons
          name="search-outline"
          size={16}
          color={mode === "search" ? colors.primary : colors.textMuted}
        />
        <Text style={[styles.modeChipText, mode === "search" && styles.modeChipTextActive]}>
          Type search
        </Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [
          styles.modeChip,
          mode === "scan" && styles.modeChipActive,
          pressed && styles.pressed,
        ]}
        onPress={openScanner}
        accessibilityRole="button"
        accessibilityLabel="Scan QR code"
      >
        <Ionicons
          name="qr-code-outline"
          size={16}
          color={mode === "scan" ? colors.primary : colors.textMuted}
        />
        <Text style={[styles.modeChipText, mode === "scan" && styles.modeChipTextActive]}>
          Scan QR
        </Text>
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title="Tree tag lookup"
        subtitle="Find a tree on your assigned plots"
        showBrand={false}
        showNotifications={false}
        showProfile={false}
        showBack
      />

      <View style={styles.topBar}>{modeToggle}</View>

      {mode === "scan" ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {scanLoading ? (
            <View style={styles.scanLoadingCard}>
              <View style={styles.scanLoadingIcon}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
              <View style={styles.scanLoadingBody}>
                <Text style={styles.scanLoadingTitle}>Looking up scanned tree</Text>
                <Text style={styles.scanLoadingText}>Matching the QR code to your assigned plots…</Text>
              </View>
            </View>
          ) : null}

          {!scanLoading && selectedTree ? (
            <View style={styles.scanSuccessBanner}>
              <View style={styles.scanSuccessIcon}>
                <Ionicons name="checkmark-circle" size={22} color={colors.healthy} />
              </View>
              <View style={styles.scanSuccessBody}>
                <Text style={styles.scanSuccessTitle}>Scan complete</Text>
                <Text style={styles.scanSuccessText}>Found tree {selectedTree.tag}</Text>
              </View>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorCard}>
              <View style={styles.errorIcon}>
                <Ionicons name="alert-circle-outline" size={20} color={colors.atRisk} />
              </View>
              <View style={styles.errorBody}>
                <Text style={styles.errorTitle}>Couldn&apos;t find that tree</Text>
                <Text style={styles.errorText}>{error}</Text>
                <Pressable
                  style={({ pressed }) => [styles.errorActionBtn, pressed && styles.pressed]}
                  onPress={openScanner}
                >
                  <Ionicons name="scan-outline" size={14} color={colors.primary} />
                  <Text style={styles.errorActionText}>Try scanning again</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {selectedTree ? (
            <TreeLookupResultCard
              tree={selectedTree}
              onLogVisit={openQuickVisit}
              onViewMap={openOnMap}
              onClear={clearSelection}
              scanMode
            />
          ) : null}

          {!scanLoading && !selectedTree && !error ? (
            <View style={styles.scanIdleCard}>
              <LinearGradient
                colors={["#E9F7EC", "#D8F3DC"]}
                style={styles.scanIdleHero}
              >
                <View style={styles.scanIdleIcon}>
                  <Ionicons name="qr-code-outline" size={34} color={colors.primary} />
                </View>
                <Text style={styles.scanIdleTitle}>Ready to scan</Text>
                <Text style={styles.scanIdleText}>
                  Open the camera and point it at a tree tag QR code. The lookup happens automatically.
                </Text>
              </LinearGradient>
              <View style={styles.scanIdleTips}>
                <ScanTipRow icon="sunny-outline" text="Use the flashlight in shaded areas" />
                <ScanTipRow icon="hand-left-outline" text="Hold steady about 6–12 inches away" />
                <ScanTipRow icon="pricetag-outline" text="Works with JT-0001 style tags" />
              </View>
              <Pressable
                style={({ pressed }) => [styles.scanPrimaryBtn, pressed && styles.pressed]}
                onPress={openScanner}
                accessibilityRole="button"
                accessibilityLabel="Open scanner"
              >
                <Ionicons name="scan-outline" size={18} color={colors.surface} />
                <Text style={styles.scanPrimaryBtnText}>Open scanner</Text>
              </Pressable>
            </View>
          ) : null}

          {!scanLoading && selectedTree ? (
            <Pressable
              style={({ pressed }) => [styles.scanSecondaryBtn, pressed && styles.pressed]}
              onPress={openScanner}
              accessibilityRole="button"
              accessibilityLabel="Scan another tree"
            >
              <Ionicons name="qr-code-outline" size={16} color={colors.primary} />
              <Text style={styles.scanSecondaryBtnText}>Scan another tree</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      ) : (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {mode === "search" ? (
          <>
            <View style={styles.searchCard}>
              <Text style={styles.searchCardTitle}>Search assigned trees</Text>
              <Text style={styles.searchCardText}>
                Find a tree by tag, species name, or plot.
              </Text>
              <View
                style={[
                  styles.searchWrap,
                  searchFocused && styles.searchWrapFocused,
                ]}
              >
                <Ionicons
                  name="search-outline"
                  size={18}
                  color={searchFocused ? colors.primary : colors.textMuted}
                />
                <TextInput
                  ref={inputRef}
                  value={query}
                  onChangeText={handleQueryChange}
                  placeholder="e.g. JT-0001, Aquilaria, Plot A…"
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="search"
                  onSubmitEditing={resolveTreeFromQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  accessibilityLabel="Search tree tag"
                />
                {lookupLoading ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : query.length > 0 ? (
                  <Pressable
                    onPress={() => handleQueryChange("")}
                    hitSlop={8}
                    accessibilityLabel="Clear search"
                  >
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.searchMetaRow}>
                {showNormalizedHint ? (
                  <Text style={styles.hint}>
                    Searching as <Text style={styles.hintStrong}>{normalizedPreview}</Text>
                  </Text>
                ) : (
                  <Text style={styles.hint}>
                    {loadingTrees
                      ? "Loading your assigned trees…"
                      : `${trees.length} tree${trees.length === 1 ? "" : "s"} on your plots`}
                  </Text>
                )}
                <Pressable
                  style={({ pressed }) => [
                    styles.searchSubmitBtn,
                    (!query.trim() || lookupLoading) && styles.searchSubmitBtnDisabled,
                    pressed && query.trim() && !lookupLoading && styles.pressed,
                  ]}
                  onPress={resolveTreeFromQuery}
                  disabled={!query.trim() || lookupLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Search"
                >
                  <Text style={styles.searchSubmitText}>Search</Text>
                </Pressable>
              </View>
            </View>

            {showSearchIdle && recentTrees.length > 0 ? (
              <View style={styles.recentSearchSection}>
                <Text style={styles.listLabel}>RECENT SEARCH</Text>
                <View style={styles.recentSearchRow}>
                  {recentTrees.map((tree) => (
                    <Pressable
                      key={tree.id}
                      style={({ pressed }) => [styles.recentSearchChip, pressed && styles.pressed]}
                      onPress={() => selectTree(tree)}
                    >
                      <Ionicons name="time-outline" size={12} color={colors.primary} />
                      <Text style={styles.recentSearchText}>{tree.tag}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {showSearchIdle && !loadingTrees ? (
              <View style={styles.tipsCard}>
                <SearchTipRow icon="pricetag-outline" text="Tree tags like JT-0001" />
                <SearchTipRow icon="leaf-outline" text="Species names such as Aquilaria" />
                <SearchTipRow icon="map-outline" text="Plot names on your assignments" />
              </View>
            ) : null}

            {loadingTrees && showSearchIdle ? (
              <View style={styles.loadingCard}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.loadingCardText}>Loading your tree list…</Text>
              </View>
            ) : null}

            {showSearchIdle && !loadingTrees && browseTrees.length > 0 ? (
              <View style={styles.listSection}>
                <Text style={styles.listLabel}>YOUR TREES</Text>
                <View style={styles.suggestionList}>
                  {browseTrees.map((tree, index) => (
                    <SuggestionRow
                      key={`browse-${tree.id}`}
                      tree={tree}
                      query=""
                      selected={selectedTree?.id === tree.id}
                      isLast={index === browseTrees.length - 1}
                      onPress={() => selectTree(tree)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {showSuggestions ? (
              <View style={styles.listSection}>
                <Text style={styles.listLabel}>
                  {lookupLoading ? "SEARCHING…" : `MATCHES (${suggestions.length})`}
                </Text>
                {showEmptySuggestions ? (
                  <View style={styles.emptyWrap}>
                    <View style={styles.emptyIcon}>
                      <Ionicons name="search-outline" size={26} color={colors.primary} />
                    </View>
                    <Text style={styles.emptyTitle}>No local matches</Text>
                    <Text style={styles.emptyText}>
                      This tag isn&apos;t in your cached list. Search the server to check your assigned plots.
                    </Text>
                    <Pressable
                      style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
                      onPress={resolveTreeFromQuery}
                    >
                      <Ionicons name="cloud-upload-outline" size={14} color={colors.primary} />
                      <Text style={styles.retryBtnText}>Search server</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.suggestionList}>
                    {suggestions.map((tree, index) => (
                      <SuggestionRow
                        key={tree.id}
                        tree={tree}
                        query={query}
                        selected={selectedTree?.id === tree.id}
                        isLast={index === suggestions.length - 1}
                        onPress={() => selectTree(tree)}
                      />
                    ))}
                  </View>
                )}
              </View>
            ) : null}
          </>
        ) : null}

        {error && mode === "search" ? (
          <View style={styles.errorCard}>
            <View style={styles.errorIcon}>
              <Ionicons name="alert-circle-outline" size={20} color={colors.atRisk} />
            </View>
            <View style={styles.errorBody}>
              <Text style={styles.errorTitle}>No tree found</Text>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          </View>
        ) : null}

        {selectedTree && mode === "search" ? (
          <View style={styles.resultSection}>
            <Text style={styles.listLabel}>SELECTED TREE</Text>
            <TreeLookupResultCard
              tree={selectedTree}
              onLogVisit={openQuickVisit}
              onViewMap={openOnMap}
              onClear={clearSelection}
            />
          </View>
        ) : null}
      </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

type IoniconName = ComponentProps<typeof Ionicons>["name"];

function SearchTipRow({ icon, text }: { icon: IoniconName; text: string }) {
  return (
    <View style={styles.tipRow}>
      <View style={styles.tipIcon}>
        <Ionicons name={icon} size={14} color={colors.primary} />
      </View>
      <Text style={styles.tipText}>{text}</Text>
    </View>
  );
}

function ScanTipRow({ icon, text }: { icon: IoniconName; text: string }) {
  return (
    <View style={styles.scanTipRow}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <Text style={styles.scanTipText}>{text}</Text>
    </View>
  );
}

function SuggestionRow({
  tree,
  query,
  selected,
  isLast,
  onPress,
}: {
  tree: ApiTree;
  query: string;
  selected: boolean;
  isLast: boolean;
  onPress: () => void;
}) {
  const statusStyle = SUGGESTION_STATUS_COLORS[tree.status] ?? SUGGESTION_STATUS_COLORS.HEALTHY;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.suggestionRow,
        !isLast && styles.suggestionRowBorder,
        selected && styles.suggestionRowSelected,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Select tree ${tree.tag}`}
    >
      <View style={[styles.statusAccent, { backgroundColor: statusStyle.color }]} />
      <View style={styles.suggestionTagBadge}>
        <Ionicons name="leaf" size={14} color={colors.primary} />
      </View>
      <View style={styles.suggestionBody}>
        <Text style={styles.suggestionTag}>{highlightMatch(tree.tag, query)}</Text>
        <Text style={styles.suggestionMeta}>
          {tree.species} · {tree.plot}
        </Text>
      </View>
      <View style={[styles.statusChip, { backgroundColor: statusStyle.bg }]}>
        <Text style={[styles.statusChipText, { color: statusStyle.color }]}>
          {statusStyle.label}
        </Text>
      </View>
    </Pressable>
  );
}

function highlightMatch(text: string, query: string) {
  const trimmed = query.trim();
  if (!trimmed) return text;

  const lowerText = text.toLowerCase();
  const lowerQuery = trimmed.toLowerCase();
  const index = lowerText.indexOf(lowerQuery);
  if (index < 0) return text;

  return (
    <>
      {text.slice(0, index)}
      <Text style={styles.matchHighlight}>{text.slice(index, index + trimmed.length)}</Text>
      {text.slice(index + trimmed.length)}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  topBar: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: 10,
  },
  modeTrack: {
    flexDirection: "row",
    gap: 6,
    backgroundColor: colors.inputBg,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
  },
  modeChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingVertical: 11,
  },
  modeChipActive: {
    backgroundColor: colors.surface,
    ...shadows.badge,
  },
  modeChipText: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.textMuted,
  },
  modeChipTextActive: {
    color: colors.primary,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.screenPaddingBottom + 24,
    gap: 14,
  },
  pressed: { opacity: 0.82 },
  searchCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
    ...shadows.card,
  },
  searchCardTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.text,
  },
  searchCardText: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.inputBg,
    borderRadius: radii.input,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: 12,
  },
  searchWrapFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  searchMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  searchSubmitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.badge,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...shadows.button,
  },
  searchSubmitBtnDisabled: {
    opacity: 0.45,
  },
  searchSubmitText: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.surface,
  },
  hint: { flex: 1, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  hintStrong: { fontWeight: "800", color: colors.primary },
  recentSearchSection: { gap: 8 },
  recentSearchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  recentSearchChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.badge,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...shadows.badge,
  },
  recentSearchText: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.primary,
  },
  tipsCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
    ...shadows.badge,
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  tipIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  loadingCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  loadingCardText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textMuted,
  },
  listSection: { gap: 8 },
  listLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  suggestionList: {
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    ...shadows.badge,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  suggestionRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  suggestionRowSelected: {
    backgroundColor: colors.mintSoft,
  },
  statusAccent: {
    width: 3,
    alignSelf: "stretch",
    borderRadius: 2,
    marginVertical: 2,
  },
  suggestionTagBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  suggestionBody: { flex: 1, gap: 2 },
  suggestionTag: { fontSize: 15, fontWeight: "800", color: colors.text },
  suggestionMeta: { fontSize: 12, fontWeight: "500", color: colors.textMuted },
  matchHighlight: { color: colors.primary, fontWeight: "800" },
  emptyWrap: {
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  emptyText: { fontSize: 13, color: colors.textMuted, textAlign: "center", lineHeight: 19 },
  retryBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.badge,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  retryBtnText: { fontSize: 13, fontWeight: "700", color: colors.primary },
  statusChip: { borderRadius: radii.badge, paddingHorizontal: 10, paddingVertical: 4 },
  statusChipText: { fontSize: 11, fontWeight: "800" },
  resultSection: { gap: 8, marginTop: 2 },
  errorCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#FDECEC",
    borderRadius: radii.input,
    padding: 14,
    borderWidth: 1,
    borderColor: "#F5C6C6",
  },
  errorIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBody: { flex: 1, gap: 4 },
  errorTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  errorText: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  errorActionBtn: {
    marginTop: 6,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.badge,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.primary,
  },
  scanLoadingCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    ...shadows.badge,
  },
  scanLoadingIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  scanLoadingBody: { flex: 1, gap: 3 },
  scanLoadingTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  scanLoadingText: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
  },
  scanSuccessBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#E8F5E9",
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: "#C8E6C9",
    padding: 12,
  },
  scanSuccessIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  scanSuccessBody: { flex: 1, gap: 2 },
  scanSuccessTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  scanSuccessText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textMuted,
  },
  scanIdleCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    ...shadows.card,
  },
  scanIdleHero: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
    gap: 8,
  },
  scanIdleIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.75)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  scanIdleTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.text,
  },
  scanIdleText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 280,
  },
  scanIdleTips: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  scanTipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  scanTipText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  scanPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 14,
    ...shadows.button,
  },
  scanPrimaryBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.surface,
  },
  scanSecondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    ...shadows.badge,
  },
  scanSecondaryBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.primary,
  },
});
