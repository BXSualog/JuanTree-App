const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

const MAGIC_BYTES: Record<string, number[][]> = {
  jpeg: [[0xff, 0xd8, 0xff]],
  png: [[0x89, 0x50, 0x4e, 0x47]],
  webp: [[0x52, 0x49, 0x46, 0x46]],
};

function matchesMagic(buffer: Buffer, signatures: number[][]): boolean {
  return signatures.some((sig) => sig.every((byte, index) => buffer[index] === byte));
}

export function parseDataUrlImage(
  dataUrl: string,
  maxBytes: number = DEFAULT_MAX_BYTES,
): { ext: string; contentType: string; buffer: Buffer } {
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
  if (!match) {
    throw new Error("Invalid photo format");
  }

  const ext = match[1].toLowerCase() === "jpg" ? "jpeg" : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], "base64");

  if (buffer.length > maxBytes) {
    throw new Error(`Photo must be under ${Math.round(maxBytes / (1024 * 1024))}MB`);
  }

  const magic = MAGIC_BYTES[ext];
  if (!magic || !matchesMagic(buffer, magic)) {
    throw new Error("Photo content does not match declared image type");
  }

  return {
    ext,
    contentType: `image/${ext === "jpeg" ? "jpeg" : ext}`,
    buffer,
  };
}
