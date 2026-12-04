import "dotenv/config";
import { defineConfig } from "prisma/config";
import manifest from "./package.json";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: manifest.prisma.seed },
  datasource: { url: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL },
});
