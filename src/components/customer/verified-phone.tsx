"use client";

import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function VerifiedPhone({ maskedPhone, returnTo, onLogout }: {
  maskedPhone: string | null;
  returnTo?: string;
  onLogout?: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    setPending(true);
    setFailed(false);
    try {
      await signOut({ redirect: false, redirectTo: returnTo });
      onLogout?.();
      if (returnTo) router.replace(returnTo);
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
      <span>{maskedPhone ? `Verified ${maskedPhone}` : "Signed in"}</span>
      <Button type="button" variant="quiet" className="min-h-11" onClick={logout} disabled={pending}>
        {pending ? "Logging out…" : "Not you? Log out"}
      </Button>
      {failed && <p className="w-full text-destructive" role="alert">Could not log out. Try again.</p>}
    </div>
  );
}
