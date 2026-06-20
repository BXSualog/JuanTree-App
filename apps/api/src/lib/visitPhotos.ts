import { saveBinaryObject, parseDataUrlImage } from "./storage";

export async function saveVisitPhoto(visitId: string, dataUrl: string, index: number): Promise<string> {
  const { ext, contentType, buffer } = parseDataUrlImage(dataUrl);
  return saveBinaryObject({
    buffer,
    contentType,
    key: `visit-photos/${visitId}-${index}.${ext}`,
  });
}

export async function saveVisitPhotos(
  visitId: string,
  dataUrls: string[],
): Promise<Array<{ storageUrl: string; capturedAt: Date }>> {
  const saved: Array<{ storageUrl: string; capturedAt: Date }> = [];
  for (let i = 0; i < dataUrls.length; i++) {
    const storageUrl = await saveVisitPhoto(visitId, dataUrls[i], i);
    saved.push({ storageUrl, capturedAt: new Date() });
  }
  return saved;
}

export async function saveInoculationPhotos(
  eventId: string,
  dataUrls: string[],
): Promise<string[]> {
  const urls: string[] = [];
  for (let i = 0; i < dataUrls.length; i++) {
    const { ext, contentType, buffer } = parseDataUrlImage(dataUrls[i]);
    const storageUrl = await saveBinaryObject({
      buffer,
      contentType,
      key: `inoculation-photos/${eventId}-${i}.${ext}`,
    });
    urls.push(storageUrl);
  }
  return urls;
}
