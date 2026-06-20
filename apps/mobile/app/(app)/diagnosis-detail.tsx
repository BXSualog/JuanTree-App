import { Redirect } from "expo-router";

/** Legacy mock route — redirects to Plant Doctor hub. */
export default function DiagnosisDetailScreen() {
  return <Redirect href="/(app)/plant-doctor" />;
}
