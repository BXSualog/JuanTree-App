import { saveBinaryObject, parseDataUrlImage } from "./storage";

export async function saveProfileImage(userId: string, dataUrl: string): Promise<string> {
  const { ext, contentType, buffer } = parseDataUrlImage(dataUrl, 2 * 1024 * 1024);
  return saveBinaryObject({
    buffer,
    contentType,
    key: `avatars/${userId}.${ext}`,
  });
}
