import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const restaurantId = "seed-restaurant";
const tableId = "seed-table-6";
const tablePath = `/r/${restaurantId}/table/${tableId}`;

test("a phone-verified order from the seeded table appears on the admin board", {
  annotation: {
    type: "manual",
    description: "Payment is manual. On a separate unpaid test order, open Pay now with Razorpay test credentials, complete checkout, and confirm the payment status and feedback page.",
  },
}, async ({ page, browser, baseURL }) => {
  const phone = process.env.E2E_OTP_PHONE;
  test.skip(!phone, "Use a test number you control and start the seeded app with mock OTP and demo code display.");
  const guestName = `Smoke ${randomUUID().slice(0, 8)}`;
  const itemName = "Garlic Bread";
  const adminContext = await browser.newContext({ baseURL });
  let orderId: string | undefined;
  let adminSignedIn = false;

  try {
    await page.goto(tablePath);
    await page.getByRole("button", { name: `Add ${itemName}`, exact: true }).click();
    await page.getByRole("button", { name: /View cart/ }).click();
    const cart = page.getByRole("dialog", { name: "Your cart" });
    await cart.getByLabel("Name (optional)").fill(guestName);
    await cart.getByRole("button", { name: "Place order", exact: true }).click();
    const verification = page.getByRole("dialog", { name: "Verify your phone" });
    await verification.getByLabel("Mobile number").fill(phone!);
    await verification.getByRole("button", { name: "Send code" }).click();
    const demo = verification.getByText(/^Demo mode: your code is \d{6}/);
    await expect(demo).toBeVisible();
    const code = /\b\d{6}\b/.exec(await demo.innerText())?.[0];
    if (!code) throw new Error("The test server did not display a demo code.");
    await verification.getByLabel("Six-digit verification code").fill(code);
    const [submission] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === "/api/orders" && response.request().method() === "POST"),
      verification.getByRole("button", { name: "Verify and place order" }).click(),
    ]);
    expect(submission.ok()).toBe(true);
    const result: { data?: { orderId?: string } } = await submission.json();
    orderId = result.data?.orderId;
    expect(orderId).toBeTruthy();
    await expect(page).toHaveURL((url) => url.pathname === `${tablePath}/order/${orderId}`);
    await expect(page.getByRole("heading", { name: "Your order", exact: true })).toBeVisible();

    const admin = await adminContext.newPage();
    await admin.goto("/login");
    await admin.getByLabel("Email address", { exact: true }).fill(process.env.E2E_ADMIN_EMAIL || "admin@restaurant.com");
    await admin.getByLabel("Password", { exact: true }).fill(process.env.E2E_ADMIN_PASSWORD || "Admin@123");
    await admin.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(admin).toHaveURL(/\/admin\/dashboard$/);
    adminSignedIn = true;
    await admin.goto("/admin/orders");

    const placed = admin.getByRole("region", { name: /^Placed/ });
    const card = placed.locator("section").filter({ has: admin.getByText(guestName, { exact: true }) });
    await expect(card.getByRole("heading", { name: "Table 6", exact: true })).toBeVisible();
    await expect(card.getByText(itemName, { exact: true })).toBeVisible();
  } finally {
    try {
      if (orderId && adminSignedIn) {
        const active = await adminContext.request.get("/api/admin/orders/active");
        expect(active.ok()).toBe(true);
        const { data }: { data: { id: string; customerName: string }[] } = await active.json();
        // On a seeded test DB, leave Table 6 free for another run. Never cancel an existing guest's bill.
        if (data.some(({ id, customerName }) => id === orderId && customerName === guestName)) {
          const cancelled = await adminContext.request.patch(`/api/admin/orders/${orderId}/status`, { data: { status: "CANCELLED" } });
          expect(cancelled.ok()).toBe(true);
        }
      }
    } finally {
      await adminContext.close();
    }
  }
});
