import { prisma } from "@/lib/prisma";
import { logServerError } from "@/lib/server-log";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true }, { headers });
  } catch (cause) {
    logServerError("Database health check failed", cause);
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
