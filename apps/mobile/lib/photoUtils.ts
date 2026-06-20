import { File } from "expo-file-system";

export async function uriToDataUrl(uri: string): Promise<string | null> {
  try {
    const file = new File(uri);
    if (!file.exists) {
      return null;
    }
    const base64 = await file.base64();
    const ext = uri.split(".").pop()?.toLowerCase();
    const mime =
      ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    return `data:${mime};base64,${base64}`;
  } catch {
    return null;
  }
}
