import { saveBinaryObject, parseDataUrlImage } from "./storage";

export async function savePlantDoctorPhoto(
  scanId: string,
  dataUrl: string,
  kind: "foliage" | "bark",
): Promise<string> {
  const { ext, contentType, buffer } = parseDataUrlImage(dataUrl, 6 * 1024 * 1024);
  return saveBinaryObject({
    buffer,
    contentType,
    key: `plant-doctor/${scanId}-${kind}.${ext}`,
  });
}
