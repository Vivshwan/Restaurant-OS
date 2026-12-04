import type { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

export const { GET } = handlers;

export async function POST(request: NextRequest, { params }: { params: Promise<{ nextauth: string[] }> }) {
  const [action, provider] = (await params).nextauth;
  if (action === "callback" && provider === "credentials") {
    const blocked = await rateLimit(request, "login");
    if (blocked) {
      if (!request.headers.has("X-Auth-Return-Redirect")) return blocked;
      const login = new URL("/login?error=CredentialsSignin&code=rate_limited", request.url);
      return Response.json({ url: login.href }, { status: 429, headers: { "Retry-After": blocked.headers.get("Retry-After") ?? "1" } });
    }
  }
  return handlers.POST(request);
}
