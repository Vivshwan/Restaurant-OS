import { hash } from "bcryptjs";
import { Prisma, Role } from "@/generated/prisma/client";
import { error, success } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { logServerError } from "@/lib/server-log";
import { signupSchema } from "@/validations/auth";

export async function POST(request: Request) {
  const blocked = await rateLimit(request, "signup");
  if (blocked) return blocked;
  const input: unknown = await request.json().catch(() => null);
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return error(parsed.error.issues[0].message, 400);

  const { email, name, phone, password } = parsed.data;
  const duplicateMessage = "An account with that email already exists.";

  try {
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) return error(duplicateMessage, 409);

    const user = await prisma.user.create({
      data: { email, name, phone: phone || null, passwordHash: await hash(password, 12), role: Role.CUSTOMER },
      select: { id: true, email: true, name: true, role: true },
    });
    return success(user, 201);
  } catch (cause) {
    // A concurrent signup can create the same email after the initial lookup.
    if (cause instanceof Prisma.PrismaClientKnownRequestError && cause.code === "P2002") {
      return error(duplicateMessage, 409);
    }
    logServerError("Signup failed", cause);
    return error("Could not create your account. Try again.", 500);
  }
}
