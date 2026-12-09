/** Decode a supported photo to pixels, then encode a fresh PNG preview.
 * File names, supplied URLs, markup and raw file bytes never become a DOM URL.
 * The caller still uploads the original File; only the on-screen preview is resized.
 */
const PHOTO_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp',
]);

export async function createPhotoPreview(file: Blob): Promise<string> {
  // FR-015: JPEG/PNG/WebP, at most 50 MiB. Server upload validation remains separate.
  if (!PHOTO_TYPES.has(file.type.toLowerCase())) throw new Error('Unsupported photo format');
  if (file.size > 50 * 1024 * 1024) throw new Error('Photo exceeds maximum size');
  const bitmap = await createImageBitmap(file);
  try {
    if (!bitmap.width || !bitmap.height) throw new Error('Invalid photo dimensions');
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Photo preview unavailable');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    bitmap.close();
  }
}
