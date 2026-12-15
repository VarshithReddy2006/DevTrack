// ============================================================================
// avatar.ts — Safe client-side avatar image processing & URL validation
// ============================================================================

const ALLOWED_IMAGE_MIME = /^image\/(png|jpeg|jpg|webp|gif)$/i;
const SAFE_AVATAR_URL_RE = /^(https?:\/\/\S+|data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+)$/i;
const MAX_INPUT_BYTES = 10 * 1024 * 1024; // 10 MB upload cap before resize
const TARGET_SIZE = 256;

export function isValidAvatarUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  return SAFE_AVATAR_URL_RE.test(value.trim());
}

/**
 * Resize and center-crop a user-selected image File into a crisp 256x256
 * compressed data URL suitable for fast persistence across DevTrack.
 * Falls back cleanly to FileReader when canvas rendering isn't available (e.g. JSDOM).
 */
export async function processAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_MIME.test(file.type)) {
    throw new Error('Please choose a PNG, JPG, WebP, or GIF image.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Image must be smaller than 10 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined') {
    return rawDataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = TARGET_SIZE;
        canvas.height = TARGET_SIZE;
        const ctx = canvas.getContext('2d');
        if (!ctx || !img.width || !img.height) {
          resolve(rawDataUrl);
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - side) / 2);
        const sy = Math.max(0, (img.height - side) / 2);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE);

        const webp = canvas.toDataURL('image/webp', 0.85);
        if (webp.startsWith('data:image/webp')) {
          resolve(webp);
          return;
        }
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
