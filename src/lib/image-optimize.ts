/**
 * Client-side image optimization: converts uploaded JPEG/PNG photos to WebP
 * while preserving original aspect ratio and visual quality.
 * Falls back to the original File if WebP encoding or Canvas is unavailable.
 */
export async function optimizeImageForUpload(
  file: File,
  maxDimension = 2048,
  quality = 0.86
): Promise<File> {
  if (
    typeof window === "undefined" ||
    !file.type.startsWith("image/") ||
    file.type === "image/gif"
  ) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/webp", quality)
    );

    if (!webpBlob || (webpBlob.size >= file.size && scale === 1)) {
      return file;
    }

    const baseName = file.name.replace(/\.[^/.]+$/, "");
    return new File([webpBlob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}

export async function optimizeImagesForUpload(files: File[]): Promise<File[]> {
  return Promise.all(files.map((f) => optimizeImageForUpload(f)));
}
