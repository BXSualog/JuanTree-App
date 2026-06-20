import { router } from "expo-router";
import { TreeTagQrScannerView } from "../../components/TreeTagQrScannerView";

export default function TreeTagScanScreen() {
  return (
    <TreeTagQrScannerView
      onClose={() => router.back()}
      onScan={(data) => {
        router.replace({
          pathname: "/(app)/tree-tag-lookup",
          params: { scanResult: data, mode: "scan" },
        });
      }}
    />
  );
}
