import { Redirect } from "expo-router";

/** Legacy mock route — redirects to real scan history. */
export default function DiagnosisResultScreen() {
  return <Redirect href="/(app)/scan-history" />;
}
