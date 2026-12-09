import "server-only";
import { requirePhoneVerification } from "@/config/auth";
import type { Session } from "next-auth";
import { maskIndianPhone, normalizeIndianPhone } from "@/lib/phone";
import { prisma } from "@/lib/prisma";

export type CheckoutProfile = { name: string; canOrder: boolean; maskedPhone: string | null; signedIn: boolean };

export async function checkoutIdentity(userId: string | undefined) {
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, role: true, phone: true, phoneVerifiedAt: true },
  });
  if (!user) return null;
  const verifiedPhone = user.phone && user.phoneVerifiedAt ? normalizeIndianPhone(user.phone) : null;
  return { id: user.id, name: user.name, verifiedPhone,
    canOrder: user.role === "ADMIN" || !requirePhoneVerification || Boolean(verifiedPhone) };
}

export async function getCheckoutProfile(session: Session | null): Promise<CheckoutProfile> {
  const identity = await checkoutIdentity(session?.user.id);
  return {
    signedIn: Boolean(identity),
    canOrder: identity?.canOrder ?? false,
    name: identity?.name === "Guest" ? "" : identity?.name ?? "",
    maskedPhone: identity?.verifiedPhone ? maskIndianPhone(identity.verifiedPhone) : null,
  };
}
