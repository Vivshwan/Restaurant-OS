import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient };
const connectionString = process.env.DATABASE_URL;
const connectionParams = connectionString ? new URL(connectionString).searchParams : undefined;
const schema = connectionParams?.get("schema") ?? undefined;

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  adapter: new PrismaPg({
    connectionString,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    max: 5,
    // node-postgres enables channel binding through a client option.
    enableChannelBinding: connectionParams?.get("channel_binding") === "require",
  }, { schema }),
});

globalForPrisma.prisma = prisma;
