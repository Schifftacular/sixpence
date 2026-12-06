// Browser-only: shrink a picture (data URL) to a small JPEG for a saved card. Keeps rows light.
export async function shrinkPicture(src: string, max = 360, quality = 0.8): Promise<string | undefined> {
  if (!src || typeof document === "undefined") return undefined;
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL("image/jpeg", quality);
    return out.length < 88000 ? out : c.toDataURL("image/jpeg", 0.6);
  } catch {
    return undefined;
  }
}
