import { prisma } from "@/lib/prisma";

export async function getMenu(restaurantId: string) {
  const categories = await prisma.category.findMany({
    where: { restaurantId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      menuItems: {
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          description: true,
          price: true,
          imageUrl: true,
          isVeg: true,
          isAvailable: true,
        },
      },
    },
  });

  return categories.map(({ menuItems, ...category }) => ({
    ...category,
    items: menuItems.map((item) => ({ ...item, price: item.price.toNumber() })),
  }));
}
