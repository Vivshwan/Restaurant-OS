import { expect, test, type Page } from "@playwright/test";
import type { ActiveAdminOrder } from "../../src/services/order-admin.service";

const activePath = "/api/admin/orders/active";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill(process.env.E2E_ADMIN_EMAIL || "admin@restaurant.com");
  await page.getByLabel("Password", { exact: true }).fill(process.env.E2E_ADMIN_PASSWORD || "Admin@123");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
}

function sampleOrder(index: number): ActiveAdminOrder {
  return {
    id: `motion-${String(index).padStart(6, "0")}`,
    tableNumber: index,
    status: index <= 8 || index === 21 ? "PLACED" : index <= 14 ? "PREPARING" : "SERVED",
    createdAt: new Date(Date.now() - (21 - index) * 1000).toISOString(),
    total: "120.00", customerName: "Motion test", maskedPhone: "",
    stockWasDeducted: false, items: [], payment: null,
  };
}

async function mockPolls(page: Page) {
  const response = await page.request.get(activePath);
  expect(response.ok()).toBeTruthy();
  const { data: realOrders }: { data: ActiveAdminOrder[] } = await response.json();
  let orders = Array.from({ length: 20 }, (_, index) => sampleOrder(index + 1));
  await page.addInitScript(() => localStorage.setItem("restaurant-os:order-alerts-muted", "true"));
  await page.route(`**${activePath}`, (route) => route.fulfill({ json: { success: true, data: [...realOrders, ...orders] } }));
  return {
    add: () => { orders = [...orders, sampleOrder(21)]; },
    move: () => { orders = orders.map((order) => order.id === sampleOrder(21).id ? { ...order, status: "PREPARING" } : order); },
    remove: () => { orders = orders.filter((order) => order.id !== sampleOrder(21).id); },
  };
}

const card = (page: Page, index: number) => page.locator(`[data-order-card="${sampleOrder(index).id}"]:not([inert])`);

test("twenty orders keep their DOM identity during polls and settle after an insertion and move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await signIn(page);
  const polls = await mockPolls(page);
  await page.goto("/admin/orders");
  await expect(page.locator('[data-order-card^="motion-"]:not([inert])')).toHaveCount(20);
  await expect.poll(() => page.locator('[data-order-card^="motion-"]').evaluateAll((cards) =>
    cards.flatMap((node) => node.getAnimations({ subtree: true })).length)).toBe(0);

  await card(page, 8).evaluate((node) => {
    const existing = Array.from(document.querySelectorAll('[data-order-card^="motion-"]:not([inert])'));
    const sample = { existing, top: node.getBoundingClientRect().top, animations: [] as string[], displacements: [] as number[] };
    Reflect.set(window, "orderMotionSample", sample);
    for (const card of existing) {
      card.addEventListener("animationstart", (event) => {
        if (event instanceof AnimationEvent) sample.animations.push(event.animationName);
      });
    }
    const track = () => {
      sample.displacements.push(node.getBoundingClientRect().top - sample.top);
      requestAnimationFrame(track);
    };
    requestAnimationFrame(track);
  });

  polls.add();
  const placed = page.getByRole("region", { name: /^Placed/ });
  await expect(placed.locator("[data-order-card]").first()).toHaveAttribute("data-order-card", sampleOrder(21).id);
  await expect(card(page, 21)).toHaveAttribute("data-order-entry", "new");
  await expect.poll(() => card(page, 8).evaluate((node) =>
    Math.abs(node.getBoundingClientRect().top - Reflect.get(window, "orderMotionSample").top))).toBeGreaterThan(24);

  polls.move();
  const preparing = page.getByRole("region", { name: /^Preparing/ });
  await expect(preparing.locator(`[data-order-card="${sampleOrder(21).id}"]:not([inert])`)).toHaveAttribute("data-order-entry", "moved");
  await page.waitForResponse((response) => response.url().endsWith(activePath));
  await page.waitForResponse((response) => response.url().endsWith(activePath));
  const observed = await page.evaluate(() => {
    const { existing, animations, displacements } = Reflect.get(window, "orderMotionSample") as {
      existing: Element[]; animations: string[]; displacements: number[];
    };
    const current = new Set(document.querySelectorAll('[data-order-card^="motion-"]:not([inert])'));
    const firstMovement = displacements.find((offset) => offset > 1) ?? 0;
    const maxDisplacement = Math.max(...displacements);
    return { retained: existing.filter((node) => current.has(node)).length, animations, firstMovement, maxDisplacement };
  });
  expect(observed.retained).toBe(20);
  expect(observed.animations).not.toContain("admin-enter");
  expect(observed.maxDisplacement).toBeGreaterThan(24);
  expect(observed.firstMovement).toBeLessThan(observed.maxDisplacement / 2);

  polls.remove();
  await expect(card(page, 21)).toHaveCount(0);
  await expect(page.locator(`[data-order-card="${sampleOrder(21).id}"]`)).toHaveCount(0);
});

test("reduced motion keeps the admin dashboard and live queue motionless on load and poll", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await page.addInitScript(() => {
    const seen = new Set<string>();
    Reflect.set(window, "adminAnimations", seen);
    const record = () => {
      document.querySelector(".admin-shell")?.getAnimations({ subtree: true }).forEach((animation) => {
        if (animation.pending || animation.playState === "running") seen.add(animation.constructor.name);
      });
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  });
  const expectStill = async () => {
    expect(await page.evaluate(() => Array.from(Reflect.get(window, "adminAnimations") as Set<string>))).toEqual([]);
  };

  await page.goto("/admin/dashboard");
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  await expect(page.getByText("Orders placed", { exact: true })).toBeVisible();
  await expect(page.locator(".admin-page")).toHaveCSS("opacity", "1");
  await expectStill();

  const polls = await mockPolls(page);
  await page.goto("/admin/orders");
  await expect(card(page, 8)).toBeVisible();
  polls.add();
  await expect(card(page, 21)).toBeVisible();
  await expect(card(page, 21)).toHaveCSS("transform", "none");
  polls.move();
  await expect(page.getByRole("region", { name: /^Preparing/ }).locator('[data-order-entry="moved"]:not([inert])')).toBeVisible();
  await expectStill();
});
