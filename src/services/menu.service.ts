import { dishImageSrc } from "@/lib/dish-image";
import { prisma } from "@/lib/prisma";

export async function getMenu(restaurantId: string) {
  const categories = await prisma.category.findMany({
    where: { restaurantId, isArchived: false },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      menuItems: {
        where: { restaurantId, isArchived: false },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          description: true,
          price: true,
          imageUrl: true,
          updatedAt: true,
          isVeg: true,
          isAvailable: true,
          stockUnavailable: true,
          badge: true,
          variants: {
            orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
            select: { id: true, name: true, price: true, isDefault: true, isAvailable: true, stockUnavailable: true, sortOrder: true },
          },
          modifierGroups: {
            where: { group: { restaurantId, isArchived: false } },
            orderBy: [{ sortOrder: "asc" }, { group: { sortOrder: "asc" } }, { groupId: "asc" }],
            select: { sortOrder: true, group: { select: {
              id: true, name: true, selectionType: true, isRequired: true, minSelect: true, maxSelect: true,
              options: {
                where: { isArchived: false },
                orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
                select: { id: true, name: true, priceDelta: true, isVeg: true, isAvailable: true, stockUnavailable: true, sortOrder: true },
              },
            } } },
          },
        },
      },
    },
  });

  return categories.map(({ menuItems, ...category }) => ({
    ...category,
    items: menuItems.map(({ price, variants, modifierGroups, updatedAt, imageUrl, ...item }) => {
      const sizes = variants.filter(({ isAvailable, stockUnavailable }) => isAvailable && !stockUnavailable)
        .map((variant) => ({ ...variant, price: variant.price.toNumber() }));
      return {
        ...item, price: price.toNumber(), variants: sizes,
        imageUrl: dishImageSrc({ id: item.id, imageUrl, updatedAt }),
        isAvailable: item.isAvailable && !item.stockUnavailable && (!variants.length || sizes.length > 0),
        fromPrice: sizes.length ? Math.min(...sizes.map((variant) => variant.price)) : price.toNumber(),
        modifierGroups: modifierGroups.map(({ sortOrder, group: { options, ...group } }) => ({
          ...group, sortOrder,
          options: options.map((option) => ({ ...option, isAvailable: option.isAvailable && !option.stockUnavailable,
            priceDelta: option.priceDelta.toNumber() })),
        })),
      };
    }),
  }));
}
