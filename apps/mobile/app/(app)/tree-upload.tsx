import { useState } from "react";

import {

  ActivityIndicator,

  Image,

  Pressable,

  ScrollView,

  StyleSheet,

  Text,

  View,

} from "react-native";

import { router, useLocalSearchParams } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import * as ImagePicker from "expo-image-picker";

import { TreeAnalyzingOverlay } from "../../components/TreeAnalyzingOverlay";

import { FieldObservationPanel } from "../../components/FieldObservationPanel";

import { colors, layout, radii } from "../../constants/theme";

import {

  checkAiServiceHealth,

  getAiBaseUrl,

  isLowConfidenceSpecies,

  isNotATreeError,

} from "../../lib/ai";

import { emptyFieldObservations, hasFieldObservations } from "../../lib/fieldObservations";

import { gateFailureMessage, runOnDeviceGate } from "../../lib/onDeviceGate";

import { runPlantDoctorAnalysis } from "../../lib/plantDoctorAnalyze";

import { persistScanPhoto, setLastScanPhotoUri } from "../../lib/scanSession";



function formatAiEngineLabel(health: Awaited<ReturnType<typeof checkAiServiceHealth>>): string {

  if (!health.ok) return "Connecting to Dr Juan AI…";

  const parts: string[] = [];

  if (health.speciesModels) parts.push("Species A1/A2");

  if (health.diseaseModel) parts.push("Disease");

  if (health.treePartModel) parts.push("Tree-part");

  if (parts.length === 0) return "Dr Juan AI service online";

  const version = health.version ? ` · v${health.version}` : "";

  return `${parts.join(" · ")} models loaded${version}`;

}



export default function TreeUploadScreen() {

  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ treeId?: string; treeTag?: string }>();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [barkUri, setBarkUri] = useState<string | null>(null);
  const [uploadStep, setUploadStep] = useState<"foliage" | "bark">("foliage");

  const [analyzing, setAnalyzing] = useState(false);

  const [analysisStep, setAnalysisStep] = useState(0);

  const [aiEngineLabel, setAiEngineLabel] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);

  const [notATree, setNotATree] = useState(false);

  const [picking, setPicking] = useState(false);

  const [fieldObservations, setFieldObservations] = useState(emptyFieldObservations);



  async function runAnalysis(foliage: string, bark?: string) {

    setError(null);

    setNotATree(false);

    setAnalysisStep(0);

    setAiEngineLabel(null);



    try {

      setAnalysisStep(0);

      const gate = await runOnDeviceGate(foliage);

      if (!gate.passed) {

        setAnalyzing(false);

        setNotATree(gate.code === "NOT_A_TREE");

        setError(gateFailureMessage(gate));

        return;

      }



      setAnalysisStep(1);

      const health = await checkAiServiceHealth();

      if (health.ok) {

        setAiEngineLabel(formatAiEngineLabel(health));

      } else {

        setAiEngineLabel(`AI offline at ${getAiBaseUrl()} — scan will queue if unreachable`);

      }



      const cachedFoliage = await persistScanPhoto(foliage);

      const cachedBark = bark ? await persistScanPhoto(bark) : undefined;



      setAnalysisStep(2);

      const scanMeta = {

        treeId: typeof params.treeId === "string" ? params.treeId : undefined,

        treeTag: typeof params.treeTag === "string" ? params.treeTag : undefined,

      };

      const outcome = await runPlantDoctorAnalysis({

        foliageUri: cachedFoliage,

        barkUri: cachedBark,

        ...scanMeta,

        fieldObservations: hasFieldObservations(fieldObservations)

          ? fieldObservations

          : undefined,

      });



      if (!outcome.ok) {

        setAnalyzing(false);

        if (outcome.offline) {

          setError(outcome.message);

          return;

        }

        if (isNotATreeError(outcome.error)) {

          setNotATree(true);

          setError(

            `${(outcome.error as Error).message} Choose a photo that clearly shows the trunk and canopy.`,

          );

        } else {

          setError(

            outcome.error instanceof Error

              ? outcome.error.message

              : "Could not analyze the image. Check that the AI service is running.",

          );

        }

        return;

      }

      const result = outcome.result;



      if (isLowConfidenceSpecies(result) && !cachedBark) {

        setAnalyzing(false);

        setUploadStep("bark");

        setError(

          "Species confidence is low. Add a bark/trunk photo to improve Aquilaria identification.",

        );

        return;

      }



      setAnalysisStep(3);

      setLastScanPhotoUri(cachedFoliage);



      setAnalysisStep(4);

      router.replace({

        pathname: "/(app)/scan-result",

        params: {

          result: JSON.stringify(result),

          source: "upload",

          retake: isLowConfidenceSpecies(result) ? "1" : "0",

          treeId: scanMeta.treeId,

          treeTag: scanMeta.treeTag,

        },

      });

    } catch (e) {

      setAnalyzing(false);

      if (isNotATreeError(e)) {

        setNotATree(true);

        setError(

          `${e.message} Choose a photo that clearly shows the trunk and canopy.`,

        );

      } else {

        setError(

          e instanceof Error

            ? e.message

            : "Could not analyze the image. Check that the AI service is running.",

        );

      }

    }

  }



  async function handlePickImage(target: "foliage" | "bark" = "foliage") {

    if (analyzing || picking) return;

    setPicking(true);

    setError(null);

    setNotATree(false);

    try {

      const res = await ImagePicker.launchImageLibraryAsync({

        mediaTypes: ["images"],

        quality: 0.7,

      });

      if (!res.canceled && res.assets[0]?.uri) {

        if (target === "bark") {

          setBarkUri(res.assets[0].uri);

        } else {

          setImageUri(res.assets[0].uri);

          setBarkUri(null);

          setUploadStep("foliage");

        }

      }

    } finally {

      setPicking(false);

    }

  }



  async function handleAnalyze() {

    if (!imageUri || analyzing) return;

    setAnalyzing(true);

    await runAnalysis(imageUri, barkUri ?? undefined);

  }



  async function handleAnalyzeWithBark() {

    if (!imageUri || !barkUri || analyzing) return;

    setAnalyzing(true);

    await runAnalysis(imageUri, barkUri);

  }



  function skipBarkStep() {

    if (!imageUri || analyzing) return;

    setAnalyzing(true);

    void runAnalysis(imageUri);

  }



  return (

    <View style={styles.root}>

      <View

        style={[

          styles.headerNav,

          { paddingTop: insets.top + layout.headerPaddingTop },

        ]}

      >

        <View style={styles.headerRow}>

          <Pressable

            onPress={() => router.back()}

            style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}

            hitSlop={10}

            accessibilityRole="button"

            accessibilityLabel="Go back"

            disabled={analyzing}

          >

            <Ionicons name="chevron-back" size={22} color={colors.surface} />

          </Pressable>

          <View style={styles.headerCenter}>

            <View style={styles.headerTitleRow}>

              <Ionicons name="images-outline" size={18} color={colors.sage} />

              <Text style={styles.headerTitle}>Upload Image</Text>

            </View>

            <Text style={styles.headerSub}>Photo-based tree diagnosis</Text>

          </View>

          <View style={styles.headerBtnSpacer} />

        </View>

      </View>



      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.body,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable

          style={({ pressed }) => [

            styles.uploadZone,

            imageUri && styles.uploadZoneFilled,

            pressed && !analyzing && styles.pressed,

          ]}

          onPress={() => handlePickImage("foliage")}

          disabled={analyzing || picking}

          accessibilityRole="button"

          accessibilityLabel="Choose a tree photo from gallery"

        >

          {imageUri ? (

            <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="cover" />

          ) : (

            <View style={styles.uploadPlaceholder}>

              <View style={styles.uploadIconWrap}>

                <Ionicons name="cloud-upload-outline" size={32} color={colors.primary} />

              </View>

              <Text style={styles.uploadTitle}>Choose a tree photo</Text>

              <Text style={styles.uploadHint}>

                Pick from your gallery — include trunk and canopy when possible

              </Text>

            </View>

          )}

          {picking ? (

            <View style={styles.pickingOverlay}>

              <ActivityIndicator color={colors.surface} />

            </View>

          ) : null}

        </Pressable>



        {imageUri ? (

          <Pressable

            style={({ pressed }) => [

              styles.changePhotoBtn,

              pressed && styles.pressed,

            ]}

            onPress={() => handlePickImage("foliage")}

            disabled={analyzing || picking}

            accessibilityRole="button"

            accessibilityLabel="Choose a different photo"

          >

            <Ionicons name="swap-horizontal-outline" size={16} color={colors.primary} />

            <Text style={styles.changePhotoText}>Choose different photo</Text>

          </Pressable>

        ) : null}



        {error ? (

          <View

            style={[

              styles.errorBanner,

              notATree ? styles.errorBannerWarning : styles.errorBannerDanger,

            ]}

          >

            <Ionicons

              name={notATree ? "leaf-outline" : "warning-outline"}

              size={15}

              color={notATree ? "#92400E" : colors.danger}

            />

            <View style={styles.errorTextWrap}>

              {notATree ? <Text style={styles.errorTitle}>Not a tree</Text> : null}

              <Text

                style={[styles.errorText, notATree && styles.errorTextWarning]}

              >

                {error}

              </Text>

            </View>

          </View>

        ) : null}



        {uploadStep === "bark" && imageUri ? (

          <View style={styles.barkStepCard}>

            <Text style={styles.barkStepTitle}>Step 2 — bark photo (optional)</Text>

            <Text style={styles.barkStepSub}>

              Add a trunk/bark image to confirm Aquilaria, or skip to analyze foliage only.

            </Text>

            <Pressable

              style={({ pressed }) => [styles.changePhotoBtn, pressed && styles.pressed]}

              onPress={() => handlePickImage("bark")}

              disabled={analyzing || picking}

            >

              <Ionicons name="images-outline" size={16} color={colors.primary} />

              <Text style={styles.changePhotoText}>

                {barkUri ? "Change bark photo" : "Add bark photo"}

              </Text>

            </Pressable>

            {barkUri ? (

              <Image source={{ uri: barkUri }} style={styles.barkPreview} resizeMode="cover" />

            ) : null}

            <View style={styles.barkActions}>

              <Pressable

                style={({ pressed }) => [styles.skipBarkBtn, pressed && styles.pressed]}

                onPress={skipBarkStep}

                disabled={analyzing}

              >

                <Text style={styles.skipBarkText}>Skip bark — analyze now</Text>

              </Pressable>

              {barkUri ? (

                <Pressable

                  style={({ pressed }) => [

                    styles.analyzeBtn,

                    styles.analyzeBtnInline,

                    analyzing && styles.analyzeBtnDisabled,

                    pressed && !analyzing && styles.pressed,

                  ]}

                  onPress={handleAnalyzeWithBark}

                  disabled={analyzing}

                >

                  <Text style={styles.analyzeBtnText}>Analyze with bark</Text>

                </Pressable>

              ) : null}

            </View>

          </View>

        ) : null}



        <FieldObservationPanel
          value={fieldObservations}
          onChange={setFieldObservations}
          disabled={analyzing}
          showNotes={false}
        />



        <Pressable

          style={({ pressed }) => [

            styles.analyzeBtn,

            (!imageUri || analyzing) && styles.analyzeBtnDisabled,

            pressed && imageUri && !analyzing && styles.pressed,

          ]}

          onPress={handleAnalyze}

          disabled={!imageUri || analyzing || uploadStep === "bark"}

          accessibilityRole="button"

          accessibilityLabel="Analyze uploaded tree photo"

        >

          {analyzing ? (

            <ActivityIndicator color={colors.surface} size="small" />

          ) : (

            <Ionicons name="sparkles-outline" size={18} color={colors.surface} />

          )}

          <Text style={styles.analyzeBtnText}>

            {analyzing ? "Analyzing…" : "Analyze tree"}

          </Text>

        </Pressable>

      </ScrollView>

      <TreeAnalyzingOverlay
        visible={analyzing}

        imageUri={imageUri}

        activeStepIndex={analysisStep}

        aiEngineLabel={aiEngineLabel}

        subtitle="Uploading to Dr Juan AI and running trained species, health, and disease models…"

      />

    </View>

  );

}



const styles = StyleSheet.create({

  root: {

    flex: 1,

    backgroundColor: colors.background,

  },

  headerNav: {

    backgroundColor: colors.primaryDark,

    paddingHorizontal: layout.screenPaddingX,

    paddingBottom: 14,

    borderBottomLeftRadius: radii.input,

    borderBottomRightRadius: radii.input,

  },

  headerRow: {

    flexDirection: "row",

    alignItems: "center",

    gap: 12,

  },

  headerCenter: {

    flex: 1,

    alignItems: "center",

    gap: 2,

  },

  headerTitleRow: {

    flexDirection: "row",

    alignItems: "center",

    gap: 6,

  },

  headerTitle: {

    fontSize: 18,

    fontWeight: "800",

    color: colors.surface,

  },

  headerSub: {

    fontSize: 12,

    fontWeight: "500",

    color: "rgba(255,255,255,0.72)",

  },

  headerBtn: {

    width: 36,

    height: 36,

    borderRadius: 18,

    backgroundColor: "rgba(255,255,255,0.14)",

    alignItems: "center",

    justifyContent: "center",

    borderWidth: 1,

    borderColor: "rgba(255,255,255,0.18)",

  },

  headerBtnSpacer: {

    width: 36,

    height: 36,

  },

  scroll: {
    flex: 1,
  },
  body: {

    paddingHorizontal: layout.screenPaddingX,

    paddingTop: 20,

    gap: 12,

  },

  uploadZone: {

    height: 280,

    minHeight: 280,

    borderRadius: radii.input,

    borderWidth: 2,

    borderColor: colors.border,

    borderStyle: "dashed",

    backgroundColor: colors.surface,

    overflow: "hidden",

  },

  uploadZoneFilled: {

    borderStyle: "solid",

    borderColor: colors.primary,

  },

  uploadPlaceholder: {

    flex: 1,

    alignItems: "center",

    justifyContent: "center",

    paddingHorizontal: 28,

    gap: 10,

  },

  uploadIconWrap: {

    width: 72,

    height: 72,

    borderRadius: 24,

    backgroundColor: colors.mint,

    alignItems: "center",

    justifyContent: "center",

    marginBottom: 4,

  },

  uploadTitle: {

    fontSize: 17,

    fontWeight: "800",

    color: colors.text,

    textAlign: "center",

  },

  uploadHint: {

    fontSize: 13,

    fontWeight: "500",

    color: colors.textMuted,

    textAlign: "center",

    lineHeight: 18,

  },

  preview: {

    width: "100%",

    height: "100%",

  },

  pickingOverlay: {

    ...StyleSheet.absoluteFillObject,

    backgroundColor: "rgba(0,0,0,0.45)",

    alignItems: "center",

    justifyContent: "center",

  },

  changePhotoBtn: {

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: 6,

    paddingVertical: 8,

  },

  changePhotoText: {

    fontSize: 13,

    fontWeight: "700",

    color: colors.primary,

  },

  errorBanner: {

    flexDirection: "row",

    alignItems: "flex-start",

    gap: 8,

    borderRadius: 12,

    paddingHorizontal: 12,

    paddingVertical: 10,

  },

  errorBannerDanger: {

    backgroundColor: "#FDECEA",

    borderWidth: 1,

    borderColor: "#F5C2C0",

  },

  errorBannerWarning: {

    backgroundColor: "#FEF9E7",

    borderWidth: 1,

    borderColor: "#F5E6A3",

  },

  errorTextWrap: {

    flex: 1,

    gap: 2,

  },

  errorTitle: {

    fontSize: 13,

    fontWeight: "800",

    color: "#78350F",

  },

  errorText: {

    fontSize: 12,

    color: colors.danger,

    lineHeight: 16,

  },

  errorTextWarning: {

    color: "#78350F",

  },

  analyzeBtn: {

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: 8,

    backgroundColor: colors.primary,

    borderRadius: radii.button,

    paddingVertical: 16,

  },

  analyzeBtnDisabled: {

    opacity: 0.5,

  },

  analyzeBtnText: {

    fontSize: 15,

    fontWeight: "800",

    color: colors.surface,

  },

  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },

  barkStepCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  barkStepTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.text,
  },
  barkStepSub: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  barkPreview: {
    width: "100%",
    height: 120,
    borderRadius: radii.input,
  },
  barkActions: {
    gap: 8,
  },
  skipBarkBtn: {
    paddingVertical: 10,
    alignItems: "center",
  },
  skipBarkText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  analyzeBtnInline: {
    marginTop: 4,
  },

});


