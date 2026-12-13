"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import type { ZodType } from "zod";

export type AdminMutationSubmit = (input: unknown, reportError?: (message: string) => void) => Promise<boolean>;

export function useAdminMutation<T>(
  path: string, schema: ZodType<T>, { method = "POST", onSuccess, sendOriginal = false }:
    { method?: "POST" | "PATCH"; onSuccess?: () => void; sendOriginal?: boolean } = {},
) {
  const router = useRouter();
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const pending = isSaving || refreshing;

  const submit: AdminMutationSubmit = async (input, reportError = toast.error) => {
    if (saving.current || refreshing) return false;
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      reportError(parsed.error.issues[0].message);
      return false;
    }

    saving.current = true;
    setIsSaving(true);
    try {
      const response = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sendOriginal ? input : parsed.data),
      });
      const result = await response.json() as { success: true; data: { message: string } } | { success: false; error: string };
      if (!result.success) {
        reportError(result.error);
        return false;
      }
      if (!response.ok) throw new Error("Unexpected mutation response");
      toast.success(result.data.message);
      if (onSuccess) onSuccess();
      else startTransition(() => router.refresh());
      return true;
    } catch {
      reportError("Couldn’t save your changes. Check your connection and try again.");
      return false;
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  return { pending, submit };
}
