export const dishImagePath = "/api/menu/images/";
export const storedDishImagePrefix = "data:image/webp;base64,";
export const dishImageUploadLimit = 4 * 1024 * 1024;
export const dishImageFileTypes = "image/jpeg,image/png,image/webp";

export function dishImageSrc({ id, imageUrl, updatedAt }: { id: string; imageUrl: string | null; updatedAt: Date }) {
  return imageUrl?.startsWith(storedDishImagePrefix)
    ? `${dishImagePath}${encodeURIComponent(id)}?v=${updatedAt.getTime()}`
    : imageUrl;
}
