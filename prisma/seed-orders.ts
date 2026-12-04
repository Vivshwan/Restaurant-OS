import "dotenv/config";
import { randomUUID } from "node:crypto";
import { OrderStatus, PaymentStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { dayMilliseconds, reportDayStart, restaurantDate } from "@/lib/report-period";
import { requireSeedPermission, SeedConfigurationError } from "./seed-safety";

const restaurantId = "seed-restaurant";
const guestName = "DEMO";
const orderPrefix = "demo-report-order-";
const batchSize = 100;
const numberOfDays = 60;
const hourMilliseconds = 60 * 60 * 1000;
const minuteMilliseconds = 60 * 1000;

function randomInt(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function orderHour() {
  const choice = Math.random();
  if (choice < 0.38) return randomInt(11, 14);
  if (choice < 0.90) return randomInt(18, 21);
  return randomInt(9, 22);
}

const feedbackComments: Record<number, string> = {
  2: "We had a long wait for our food.",
  3: "Food was fine and service was a little slow.",
  4: "Good food and friendly staff.",
  5: "Loved the food. We'll be back!",
};

async function removeDemoOrders() {
  const demo = { restaurantId, guestName, id: { startsWith: orderPrefix } };
  while (true) {
    const batch = await prisma.order.findMany({ where: demo, select: { id: true }, take: batchSize });
    if (!batch.length) return;
    const where = { ...demo, id: { ...demo.id, in: batch.map(({ id }) => id) } };
    await prisma.$transaction([
      prisma.feedback.deleteMany({ where: { order: where } }),
      prisma.payment.deleteMany({ where: { order: where } }),
      prisma.orderItem.deleteMany({ where: { order: where } }),
      prisma.order.deleteMany({ where }),
    ]);
  }
}

async function seedOrders() {
  requireSeedPermission();
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: {
      taxPercent: true,
      tables: { select: { id: true }, orderBy: { number: "asc" } },
      menuItems: { select: { id: true, price: true, category: { select: { sortOrder: true } } }, orderBy: { id: "asc" } },
    },
  });
  const nachos = restaurant?.menuItems.find(({ id }) => id === "seed-nachos");
  if (!restaurant || !restaurant.tables.length || !nachos || restaurant.menuItems.length < 2) {
    throw new SeedConfigurationError("Run the restaurant seed and make sure its tables and Nachos are present before seeding orders.");
  }

  const favorites = restaurant.menuItems.filter(({ id }) => id !== nachos.id);
  const weightedMenu = favorites.flatMap((item) => Array<typeof item>(item.category.sortOrder <= 1 ? 3 : 2).fill(item));
  const lastDay = reportDayStart(restaurantDate(new Date())).getTime() - dayMilliseconds;
  const orders: Prisma.OrderCreateManyInput[] = [];
  const items: Prisma.OrderItemCreateManyInput[] = [];
  const payments: Prisma.PaymentCreateManyInput[] = [];
  const feedback: Prisma.FeedbackCreateManyInput[] = [];
  let orderCount = 0;

  async function writeBatch() {
    if (!orders.length) return;
    await prisma.$transaction([
      prisma.order.createMany({ data: orders }),
      prisma.orderItem.createMany({ data: items }),
      prisma.payment.createMany({ data: payments }),
      prisma.feedback.createMany({ data: feedback }),
    ]);
    orderCount += orders.length;
    orders.length = items.length = payments.length = feedback.length = 0;
  }

  await removeDemoOrders();
  for (let offset = numberOfDays - 1; offset >= 0; offset--) {
    const day = lastDay - offset * dayMilliseconds;
    const date = restaurantDate(new Date(day));
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const dailyCount = weekend ? randomInt(20, 32) : randomInt(10, 19);
    for (let index = 0; index < dailyCount; index++) {
      const id = `${orderPrefix}${randomUUID()}`;
      const placed = day + orderHour() * hourMilliseconds + randomInt(0, 59) * minuteMilliseconds;
      const createdAt = new Date(placed);
      const paidAt = new Date(placed + randomInt(22, 60) * minuteMilliseconds);
      const tableId = restaurant.tables[randomInt(0, restaurant.tables.length - 1)].id;
      const includeNachos = offset % 5 === 0 && index === 0;
      const selection = includeNachos ? [nachos] : [];
      const lineCount = randomInt(1, Math.min(5, favorites.length + selection.length));
      while (selection.length < lineCount) {
        const item = weightedMenu[randomInt(0, weightedMenu.length - 1)];
        if (!selection.some(({ id }) => id === item.id)) selection.push(item);
      }

      let subtotal = new Prisma.Decimal(0);
      for (const [line, item] of selection.entries()) {
        const premium = item.id === nachos.id;
        const quantity = premium ? 1 : randomInt(1, Math.random() < 0.2 ? 3 : 2);
        const unitPrice = premium ? Prisma.Decimal.max(item.price, 27) : item.price;
        subtotal = subtotal.plus(unitPrice.times(quantity));
        items.push({
          id: `${id}-item-${line}`, orderId: id, menuItemId: item.id, quantity, unitPrice,
          stockDeducted: true, createdAt, updatedAt: createdAt,
        });
      }
      const tax = subtotal.times(restaurant.taxPercent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      const total = subtotal.plus(tax);
      orders.push({ id, restaurantId, tableId, guestName, status: OrderStatus.COMPLETED, subtotal, tax, total, createdAt, updatedAt: paidAt });
      payments.push({
        orderId: id, provider: "demo", providerOrderId: id, providerPaymentId: id,
        amount: total, status: PaymentStatus.PAID, createdAt: paidAt, updatedAt: paidAt,
      });
      if (Math.random() < 0.32) {
        const ratings = [2, 3, 4, 4, 4, 5, 5, 5, 5];
        const rating = ratings[randomInt(0, ratings.length - 1)];
        feedback.push({ orderId: id, rating, comment: Math.random() < 0.45 ? feedbackComments[rating] : null, createdAt: paidAt, updatedAt: paidAt });
      }
      if (orders.length >= batchSize) await writeBatch();
    }
  }
  await writeBatch();
  console.log(`Created ${orderCount} demo orders over ${numberOfDays} days.`);
}

try {
  await seedOrders();
} catch (error) {
  console.error(error instanceof SeedConfigurationError ? error.message : "Demo order seed failed.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
