import { expect, test, type Page } from "@playwright/test";

const tablePath = process.env.E2E_TABLE_PATH || "/r/seed-restaurant/table/seed-table-6";
const dish = "Bruschetta";

async function openMenu(page: Page, phone = process.env.E2E_OTP_PHONE) {
  await page.goto(tablePath);
  const send = page.getByRole("button", { name: "Send verification code" });
  const add = page.getByRole("button", { name: `Add ${dish}`, exact: true });
  await expect(send.or(add)).toBeVisible();
  if (await send.isVisible()) {
    test.skip(!phone, "Supply a test number for the seeded server when entry OTP is enabled.");
    await page.getByLabel("Mobile number").fill(phone!);
    await send.click();
    const demo = page.getByText(/^Demo mode: your code is \d{6}/);
    await expect(demo).toBeVisible();
    const code = (await demo.innerText()).match(/\b\d{6}\b/)?.[0];
    expect(code).toBeTruthy();
    await page.getByLabel("Six-digit verification code").fill(code!);
    await page.getByRole("button", { name: "Verify and view menu" }).click();
  }
  await expect(add).toBeVisible();
}

async function observeMotion(page: Page) {
  await page.addInitScript(() => {
    const running = new Set<string>();
    const inspect = () => {
      for (const animation of document.getAnimations()) {
        if (animation.playState === "running" || animation.pending) {
          running.add(animation instanceof CSSAnimation ? animation.animationName : animation.constructor.name);
        }
      }
      requestAnimationFrame(inspect);
    };
    Object.defineProperty(window, "observedMotion", { value: running });
    requestAnimationFrame(inspect);
  });
}

test("reduced motion keeps home and menu visible and motionless during interactions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await observeMotion(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("opacity", "1");
  const image = page.getByRole("img", { name: /server sets down grilled paneer/i });
  await expect(image).toBeVisible();
  await expect(image).toHaveCSS("opacity", "1");
  const steps = page.getByRole("heading", { name: "How ordering works" });
  await steps.scrollIntoViewIfNeeded();
  await expect(steps).toBeVisible();

  async function expectNoMotion() {
    const findings = await page.evaluate(() => ({
      running: Array.from(Reflect.get(window, "observedMotion") as Set<string>),
      transformTransitions: Array.from(document.querySelectorAll("*")).filter((element) => {
        const style = getComputedStyle(element);
        const durations = style.transitionDuration.split(",").map(Number.parseFloat);
        return style.transitionProperty.split(",").some((property, index) =>
          /^(all|transform|translate|rotate|scale)$/.test(property.trim()) && durations[index % durations.length] > 0);
      }).map((element) => element.tagName),
    }));
    expect(findings).toEqual({ running: [], transformTransitions: [] });
  }

  await expectNoMotion();
  await openMenu(page, process.env.E2E_MOTION_REDUCED_PHONE || process.env.E2E_OTP_PHONE);
  const search = page.getByRole("searchbox", { name: "Search menu" });
  await search.fill("brusch");
  await expect(page.getByRole("heading", { name: dish })).toBeVisible();
  await expect(page.getByText("₹240", { exact: true })).toBeVisible();
  await search.clear();
  await page.getByRole("switch", { name: "Veg only" }).click();
  await page.getByRole("button", { name: `Add ${dish}`, exact: true }).click();
  await expect(page.getByRole("button", { name: /View cart/ })).toBeVisible();
  await expectNoMotion();
});

test("menu filters, quantities, customization, and cart remain interactive", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const [, , restaurantId, , tableId] = tablePath.split("/");
  const orderStorageKey = "restaurant-os:order:" + JSON.stringify([restaurantId, tableId]);
  await page.addInitScript((key) => localStorage.setItem(key, "motion-menu-poll"), orderStorageKey);
  let menuPolls = 0;
  await page.route("**/api/orders/motion-menu-poll/status?*", async (route) => {
    menuPolls += 1;
    await route.fulfill({ json: { success: true, data: {
      status: menuPolls === 1 ? "PLACED" : "PREPARING", updatedAt: new Date().toISOString(),
    } } });
  });
  await openMenu(page, process.env.E2E_MOTION_SECOND_PHONE || process.env.E2E_OTP_PHONE);
  const search = page.getByRole("searchbox", { name: "Search menu" });
  await search.fill("no matches expected");
  await expect(page.getByText("No dishes match.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(search).toBeFocused();
  await page.getByRole("button", { name: `Add ${dish}`, exact: true }).click();
  await page.getByRole("button", { name: `Increase ${dish} quantity` }).click();
  await page.getByRole("button", { name: /View cart/ }).click();
  const cart = page.getByRole("dialog", { name: "Your cart" });
  await expect(cart.getByText("2 items", { exact: true })).toBeVisible();
  await cart.getByRole("button", { name: "Review order" }).click();
  await expect(cart.getByRole("button", { name: /Place order/ })).toBeVisible();
  await cart.getByRole("button", { name: "Close cart" }).click();
  const theme = page.getByRole("button", { name: "Theme", exact: true });
  await theme.click();
  await page.getByRole("radio", { name: "Light", exact: true }).locator("..").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("radio", { name: "Dark", exact: true }).locator("..").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Escape");
  await expect(theme).toBeFocused();
  const customizableDish = process.env.E2E_CUSTOMIZABLE_DISH;
  if (customizableDish) {
    await page.getByRole("button", { name: `Add ${customizableDish}`, exact: true }).click();
    const sheet = page.getByRole("dialog", { name: customizableDish });
    await expect(sheet).toBeVisible();
    const title = sheet.getByRole("heading", { name: customizableDish, exact: true });
    await title.click({ trial: true });
    const bounds = await title.boundingBox();
    expect(bounds).toBeTruthy();
    const start = { x: bounds!.x + bounds!.width / 2, y: bounds!.y + bounds!.height / 2 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x, start.y + 110, { steps: 8 });
    await page.mouse.up();
    await expect(sheet).toHaveCount(0);
  }
  await page.getByRole("button", { name: /View cart/ }).click();
  await cart.getByRole("button", { name: "Remove" }).click();
  await expect(cart.getByRole("button", { name: "Back to menu" })).toBeFocused();
  await cart.getByRole("button", { name: "Back to menu" }).click();
  await expect(page.getByRole("button", { name: /View cart/ })).toHaveCount(0);
  const heading = page.getByRole("heading", { name: dish });
  const renderedDish = await heading.elementHandle();
  await expect(page.getByText("Order preparing", { exact: true })).toBeVisible({ timeout: 15_000 });
  expect(menuPolls).toBeGreaterThanOrEqual(2);
  expect(await heading.evaluate((node, previous) => node === previous, renderedDish)).toBe(true);
});

test("the order status changes during polling without replaying the confirmation", async ({ page }) => {
  const orderPath = process.env.E2E_POLL_ORDER_PATH;
  test.skip(!orderPath, "Set a scoped order URL for a seeded, unpaid order in Preparing.");
  await observeMotion(page);
  let polls = 0;
  const route = "**/api/orders/*/status?*";
  await page.route(route, async (request) => {
    const response = await request.fetch();
    const payload = await response.json();
    polls += 1;
    if (polls >= 2 && payload.success) {
      payload.data.status = "SERVED";
      payload.data.updatedAt = new Date(Date.parse(payload.data.updatedAt) + 1_000).toISOString();
    }
    await request.fulfill({ response, json: payload });
  });
  await page.goto(orderPath!);
  await expect(page.getByRole("heading", { name: "Thank you", exact: true })).toBeVisible();
  await expect(page.getByText("The kitchen is preparing your order.")).toBeVisible();
  await expect.poll(() => page.locator(".guest-order-hero").evaluate((hero) =>
    hero.getAnimations({ subtree: true }).filter((animation) => animation.playState === "running").length)).toBe(0);
  await page.evaluate(() => (Reflect.get(window, "observedMotion") as Set<string>).clear());
  await expect(page.getByText("Your food is served.")).toBeVisible({ timeout: 15_000 });
  expect(polls).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
  const seen = await page.evaluate(() => Array.from(Reflect.get(window, "observedMotion") as Set<string>));
  expect(seen).not.toContain("motion-check-draw");
  expect(seen).not.toContain("motion-card-in");
});
