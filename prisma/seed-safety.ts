import { z } from "zod";

export class SeedConfigurationError extends Error {}

export function requireSeedPermission() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PRODUCTION_SEED !== "true") {
    throw new SeedConfigurationError("Production seeding requires ALLOW_PRODUCTION_SEED=true.");
  }
}

const credentials = z.object({ email: z.email(), password: z.string().min(8).max(72) });

export function getSeedCredentials() {
  const development = !process.env.NODE_ENV || process.env.NODE_ENV === "development";
  const admin = credentials.safeParse({
    email: process.env.SEED_ADMIN_EMAIL?.trim() || (development ? "admin@restaurant.com" : undefined),
    password: process.env.SEED_ADMIN_PASSWORD || (development ? "Admin@123" : undefined),
  });
  if (!admin.success) {
    throw new SeedConfigurationError("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (8–72 characters).");
  }
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || (development ? "Customer@123" : undefined);
  if (!customerPassword) return { admin: admin.data, customer: null };
  const customer = credentials.safeParse({
    email: process.env.SEED_CUSTOMER_EMAIL?.trim() || (development ? "customer@restaurant.com" : undefined),
    password: customerPassword,
  });
  if (!customer.success) {
    throw new SeedConfigurationError("Set SEED_CUSTOMER_EMAIL and SEED_CUSTOMER_PASSWORD (8–72 characters) to seed a customer.");
  }
  return { admin: admin.data, customer: customer.data };
}
