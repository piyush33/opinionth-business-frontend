// What an uploaded picture may be: the same rules as the server (JPEG, PNG,
// GIF or WebP, at most 10 MB). HEIC (iPhone photos) gets its own message.
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/gif,image/webp";
export const MAX_IMAGE_MB = 10;

/** Why this file can't be uploaded, or null when it can. */
export function imageProblem(file: File): string | null {
  const name = file.name.toLowerCase();
  if (/\.(heic|heif)$/.test(name) || /image\/hei[cf]/.test(file.type))
    return "iPhone HEIC photos aren't supported yet. Export it as JPEG (or set Camera › Formats to Most Compatible) and try again.";
  if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) return "Choose a JPEG, PNG, GIF or WebP image.";
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `That image is over ${MAX_IMAGE_MB} MB. Choose a smaller one.`;
  return null;
}
