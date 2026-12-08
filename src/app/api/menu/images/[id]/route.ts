import sharp from "sharp";
import { z } from "zod";
import { isPrismaError } from "@/lib/admin-mutation";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { dishImageUploadLimit, storedDishImagePrefix } from "@/lib/dish-image";
import { prisma } from "@/lib/prisma";
import { logServerError } from "@/lib/server-log";

const itemId = z.string().min(1).max(128);
type Context = { params: Promise<{ id: string }> };

function isSupportedPhoto(bytes: Buffer) {
  return bytes.subarray(0, 3).toString("hex") === "ffd8ff" ||
    bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ||
    (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP");
}

export async function GET(_request: Request, { params }: Context) {
  const id = itemId.safeParse((await params).id);
  if (!id.success) return error("Dish photo not found.", 404);
  const item = await prisma.menuItem.findUnique({
    where: { id: id.data, isArchived: false, category: { isArchived: false } },
    select: { imageUrl: true },
  });
  if (!item?.imageUrl?.startsWith(storedDishImagePrefix)) return error("Dish photo not found.", 404);
  return new Response(Uint8Array.from(Buffer.from(item.imageUrl.slice(storedDishImagePrefix.length), "base64")), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request: Request, { params }: Context) {
  try {
    const restaurant = await getAdminRestaurant();
    if (!restaurant) return error("You do not have access to manage this restaurant.", 403);
    const id = itemId.safeParse((await params).id);
    if (!id.success) return error("Invalid dish.", 400);
    if (Number(request.headers.get("content-length")) > dishImageUploadLimit) {
      return error("Choose an image no larger than 4 MB.", 413);
    }
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    if (!request.body) return error("Choose an image to upload.", 400);
    const reader = request.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > dishImageUploadLimit) {
          await reader.cancel().catch(() => {});
          return error("Choose an image no larger than 4 MB.", 413);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    if (!bytes) return error("Choose an image to upload.", 400);
    const input = Buffer.concat(chunks);
    if (!isSupportedPhoto(input)) return error("Choose a JPG, PNG or WebP image.", 415);
    let photo: Buffer;
    try {
      photo = await sharp(input, { limitInputPixels: 24_000_000, failOn: "error" })
        .rotate().resize(640, 640, { fit: "inside", withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
    } catch {
      return error("This image could not be opened. Choose a valid JPG, PNG or WebP image.", 400);
    }
    await prisma.menuItem.update({
      where: { id: id.data, restaurantId: restaurant.id },
      data: { imageUrl: storedDishImagePrefix + photo.toString("base64") },
    });
    return success({ message: "Dish photo uploaded." });
  } catch (cause) {
    if (isPrismaError(cause, "P2025")) return error("This dish is outside your restaurant or no longer exists.", 403);
    logServerError("Dish photo upload failed", cause);
    return error("Could not upload the photo. Try again.", 500);
  }
}
