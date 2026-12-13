"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { PhoneVerification } from "@/components/customer/phone-verification";

export function WelcomeVerification({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [refreshing, refresh] = useTransition();
  return <PhoneVerification initialName={initialName} refreshing={refreshing} onVerified={() => refresh(() => router.refresh())} />;
}
