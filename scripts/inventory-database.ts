import "dotenv/config";
import { SeedConfigurationError } from "../prisma/seed-safety";

export function databaseHost() {
  try {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (["postgresql:", "postgres:"].includes(url.protocol) && url.hostname) return url.hostname;
  } catch {
    // Report configuration errors without including the input URL.
  }
  throw new SeedConfigurationError("DATABASE_URL must be a valid PostgreSQL URL.");
}

export function reportInventoryError(error: unknown) {
  if (error instanceof SeedConfigurationError) {
    console.error(error.message);
  } else {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    const suffix = typeof code === "string" && /^[A-Z0-9_]{2,16}$/.test(code) ? ` (${code})` : "";
    console.error(`Inventory operation stopped${suffix}.`);
  }
  process.exitCode = 1;
}
