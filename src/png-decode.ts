export interface DecodedImage {
  imageData: ImageData;
  width: number;
  height: number;
  dataUrl: string;
}

export async function decodePng(
  bytes: Uint8Array,
  mimeType: string = "image/png",
): Promise<DecodedImage> {
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        img.onload = null;
        img.onerror = null;
      };
      img.onload = () => {
        cleanup();
        resolve();
      };
      img.onerror = () => {
        cleanup();
        reject(new Error("Image decode failed"));
      };
    });
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, w, h);
    const dataUrl = canvas.toDataURL("image/png");
    return { imageData, width: w, height: h, dataUrl };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function computeExportScale(
  width: number,
  height: number,
): { scale: number; downscaled: boolean; targetMax: number } {
  const maxSide = Math.max(width, height);
  const pixels = width * height;
  if (pixels > 8_000_000 || maxSide > 4096) {
    return { scale: 1024 / maxSide, downscaled: true, targetMax: 1024 };
  }
  if (maxSide > 2048) {
    return { scale: 2048 / maxSide, downscaled: true, targetMax: 2048 };
  }
  return { scale: 1, downscaled: false, targetMax: maxSide };
}
