import "server-only";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function getAdminRestaurant() {
  const user = (await auth())?.user;
  if (user?.role !== "ADMIN" || !user.id) return null;

  return prisma.restaurant.findFirst({
    where: { ownerId: user.id, owner: { role: "ADMIN" } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, name: true, ownerId: true },
  });
}
