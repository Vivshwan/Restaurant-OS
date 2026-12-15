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
  const itemName = "Bruschetta";
  const adminContext = await browser.newContext({ baseURL });
  let orderId: string | undefined;
  let adminSignedIn = false;

  try {
    await page.goto(tablePath);
    const add = page.getByRole("button", { name: `Add ${itemName}`, exact: true });
    const entry = page.getByRole("button", { name: "Send verification code" });
    await expect(add.or(entry)).toBeVisible();

    async function enterCode(send: typeof entry) {
      await page.getByLabel("Mobile number").fill(phone!);
      await send.click();
      const demo = page.getByText(/^Demo mode: your code is \d{6}/);
      await expect(demo).toBeVisible();
      const code = /\b\d{6}\b/.exec(await demo.innerText())?.[0];
      if (!code) throw new Error("The test server did not display a demo code.");
      await page.getByLabel("Six-digit verification code").fill(code);
    }

    const verifyAtEntry = await entry.isVisible();
    if (verifyAtEntry) {
      await enterCode(entry);
      await page.getByRole("button", { name: "Verify and view menu" }).click();
      await expect(page).toHaveURL((url) => url.pathname === tablePath);
    }

    await add.click();
    await page.getByRole("button", { name: /View cart/ }).click();
    const cart = page.getByRole("dialog", { name: "Your cart" });
    await cart.getByRole("button", { name: "Review order" }).click();
    await cart.getByLabel("Name (optional)").fill(guestName);
    let submit = cart.getByRole("button", { name: /^Place order/ });
    if (!verifyAtEntry) {
      await submit.click();
      const verification = page.getByRole("dialog", { name: "Verify your phone" });
      await enterCode(verification.getByRole("button", { name: "Send code" }));
      submit = verification.getByRole("button", { name: "Verify and place order" });
    }
    const [submission] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === "/api/orders" && response.request().method() === "POST"),
      submit.click(),
    ]);
    expect(submission.ok()).toBe(true);
    const result: { data?: { orderId?: string } } = await submission.json();
    orderId = result.data?.orderId;
    expect(orderId).toBeTruthy();
    await expect(page).toHaveURL((url) => url.pathname === `${tablePath}/order/${orderId}`);
    await expect(page.getByRole("heading", { name: "Thank you", exact: true })).toBeVisible();

    const admin = await adminContext.newPage();
    await admin.goto("/login");
    await admin.getByLabel("Email address", { exact: true }).fill(process.env.E2E_ADMIN_EMAIL || "admin@restaurant.com");
    await admin.getByLabel("Password", { exact: true }).fill(process.env.E2E_ADMIN_PASSWORD || "Admin@123");
    await admin.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(admin).toHaveURL(/\/admin\/dashboard$/);
    adminSignedIn = true;
    await admin.goto("/admin/orders");

    const placed = admin.getByRole("region", { name: /^Placed/ });
    const orderRef = orderId!.slice(-6).toUpperCase();
    const card = placed.getByRole("region", { name: "Table 6, order " + orderRef, exact: true });
    await expect(card.getByText(guestName, { exact: false })).toBeVisible();
    await expect(card.getByRole("heading", { name: "Table 06", exact: true })).toBeVisible();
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
