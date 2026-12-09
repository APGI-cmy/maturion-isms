/** Decode supported photos to pixels, then encode a new PNG preview.
 * The original File remains unchanged for upload. Decoding never renders a document.
 */
type PhotoMime = 'image/jpeg' | 'image/png' | 'image/webp';

function photoMime(type: string): PhotoMime | undefined {
  switch (type.toLowerCase()) {
    case 'image/jpeg': return 'image/jpeg';
    case 'image/png': return 'image/png';
    case 'image/webp': return 'image/webp';
    default: return undefined;
  }
}

function photoBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reader.onabort = () => reject(new Error('Photo decoding failed'));
    reader.onload = () => {
      try {
        if (!reader.result || typeof reader.result === 'string') throw new Error('Invalid photo data');
        const bytes = new Uint8Array(reader.result);
        const chunks: string[] = [];
        for (let offset = 0; offset < bytes.length; offset += 24576) {
          // Whole three-byte groups keep base64 concatenation exact without a large binary string.
          chunks.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + 24576))));
        }
        // Encode bytes, never a supplied URL or MIME prefix.
        resolve(chunks.join(''));
      } catch {
        reject(new Error('Photo decoding failed'));
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

async function decodePhoto(file: Blob, mime: PhotoMime): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file); } catch { /* Try the older image decoder. */ }
  }
  const encoded = await photoBase64(file);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => { image.onload = image.onerror = null; resolve(image); };
    image.onerror = () => {
      image.onload = image.onerror = null;
      image.removeAttribute('src');
      reject(new Error('Photo decoding failed'));
    };
    image.src = 'data:' + mime + ';base64,' + encoded;
  });
}

export async function createPhotoPreview(file: Blob): Promise<string> {
  const mime = photoMime(file.type);
  if (!mime) throw new Error('Unsupported photo format');
  if (file.size > 50 * 1024 * 1024) throw new Error('Photo exceeds maximum size');
  const image = await decodePhoto(file, mime);
  try {
    if (!image.width || !image.height) throw new Error('Invalid photo dimensions');
    const scale = Math.min(1, 1024 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Photo preview unavailable');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    if ('close' in image) image.close();
    else image.removeAttribute('src');
  }
}
