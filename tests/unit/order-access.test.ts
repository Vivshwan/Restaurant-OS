import { expect, test } from "vitest";
import { orderAccessWhere, type OrderViewer } from "@/lib/order-access";

const scope = { orderId: "bill", restaurantId: "restaurant", tableId: "table" };

test("binds order access to scope and preserves links for legacy guest orders", () => {
  expect(orderAccessWhere(scope, null)).toEqual({
    id: "bill", restaurantId: "restaurant", tableId: "table", OR: [{ userId: null }],
  });
});

test("allows the owner and excludes another customer", () => {
  const owner: OrderViewer = { id: "owner", role: "CUSTOMER" };
  const other: OrderViewer = { id: "other", role: "CUSTOMER" };
  expect(orderAccessWhere(scope, owner).OR).toContainEqual({ userId: "owner" });
  expect(orderAccessWhere(scope, other).OR).not.toContainEqual({ userId: "owner" });
});

test("privileges an admin only through ownership of the scoped restaurant", () => {
  expect(orderAccessWhere(scope, { id: "staff", role: "ADMIN" }).OR).toEqual([
    { userId: null }, { userId: "staff" }, { restaurant: { ownerId: "staff", owner: { role: "ADMIN" } } },
  ]);
});
