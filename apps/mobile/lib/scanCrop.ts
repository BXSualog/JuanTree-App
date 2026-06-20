/**
 * Crop a camera capture to the on-screen scan reticle (Dr Juan viewfinder box).
 *
 * Camera preview uses "cover" scaling on the full screen; this maps screen
 * reticle coordinates to the corresponding region in the captured photo.
 */

import { manipulateAsync, SaveFormat } from "expo-image-manipulator";

/** Matches L-bracket size in the Dr Juan scan viewfinder. */
export const SCAN_RETICLE_CORNER_INSET = 32;

export interface ScanReticleRect {
  top: number;
  side: number;
  width: number;
  height: number;
  /** Inset from reticle edges so capture stays inside the corner brackets. */
  inset?: number;
}

export interface PhotoCropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

/** Map reticle (screen px) → crop rect (photo px) for cover-mode preview. */
export function computePhotoCropRect(
  photoWidth: number,
  photoHeight: number,
  screenWidth: number,
  screenHeight: number,
  reticle: ScanReticleRect,
): PhotoCropRect {
  const screenAspect = screenWidth / screenHeight;
  const photoAspect = photoWidth / photoHeight;

  let visibleW: number;
  let visibleH: number;
  let offsetX: number;
  let offsetY: number;

  if (photoAspect > screenAspect) {
    visibleH = photoHeight;
    visibleW = photoHeight * screenAspect;
    offsetX = (photoWidth - visibleW) / 2;
    offsetY = 0;
  } else {
    visibleW = photoWidth;
    visibleH = photoWidth / screenAspect;
    offsetX = 0;
    offsetY = (photoHeight - visibleH) / 2;
  }

  const scale = visibleW / screenWidth;

  const inset = Math.min(reticle.inset ?? 0, reticle.width / 2 - 1, reticle.height / 2 - 1);
  const originX = offsetX + (reticle.side + inset) * scale;
  const originY = offsetY + (reticle.top + inset) * scale;
  const width = (reticle.width - inset * 2) * scale;
  const height = (reticle.height - inset * 2) * scale;

  return clampCropRect({ originX, originY, width, height }, photoWidth, photoHeight);
}

function clampCropRect(rect: PhotoCropRect, imageW: number, imageH: number): PhotoCropRect {
  let width = Math.max(1, Math.floor(rect.width));
  let height = Math.max(1, Math.floor(rect.height));
  let originX = Math.floor(rect.originX);
  let originY = Math.floor(rect.originY);

  originX = Math.max(0, Math.min(originX, imageW - 1));
  originY = Math.max(0, Math.min(originY, imageH - 1));
  width = Math.max(1, Math.min(width, imageW - originX));
  height = Math.max(1, Math.min(height, imageH - originY));

  return { originX, originY, width, height };
}

/**
 * Re-encode the capture so pixel layout matches the on-screen preview (EXIF-aware).
 */
async function normalizePhotoPixels(
  uri: string,
  reportedWidth?: number,
  reportedHeight?: number,
): Promise<{ uri: string; width: number; height: number }> {
  const resizeWidth =
    reportedWidth && reportedWidth > 0
      ? reportedWidth
      : reportedHeight && reportedHeight > 0
        ? reportedHeight
        : 1920;

  const oriented = await manipulateAsync(
    uri,
    [{ resize: { width: resizeWidth } }],
    { compress: 1, format: SaveFormat.JPEG },
  );

  return {
    uri: oriented.uri,
    width: oriented.width ?? resizeWidth,
    height: oriented.height ?? reportedHeight ?? resizeWidth,
  };
}

export async function cropPhotoToReticle(
  uri: string,
  photoWidth: number | undefined,
  photoHeight: number | undefined,
  screenWidth: number,
  screenHeight: number,
  reticle: ScanReticleRect,
): Promise<string> {
  const normalized = await normalizePhotoPixels(uri, photoWidth, photoHeight);

  const crop = computePhotoCropRect(
    normalized.width,
    normalized.height,
    screenWidth,
    screenHeight,
    reticle,
  );

  const result = await manipulateAsync(
    normalized.uri,
    [{ crop }],
    { compress: 0.88, format: SaveFormat.JPEG },
  );

  return result.uri;
}
