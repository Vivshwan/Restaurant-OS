"use client";

import { CircleAlert, Info, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";
import type { OrderScope } from "@/validations/order";
import type { PaymentCallback } from "@/validations/payment";

type CheckoutOrder = { razorpayOrderId: string; amount: number; currency: string; keyId: string };
type Checkout = {
  on(event: "payment.failed", handler: () => void): void;
  open(): void;
  close(): void;
};
type CheckoutOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  theme: { color: string };
  retry: { enabled: boolean };
  handler: (response: PaymentCallback) => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => Checkout;
  }
}

let checkoutScript: Promise<NonNullable<Window["Razorpay"]>> | undefined;

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  checkoutScript ??= new Promise<NonNullable<Window["Razorpay"]>>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    const timeout = window.setTimeout(fail, 15000);

    function fail() {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error("Could not load Razorpay checkout. Try again."));
    }

    script.onerror = fail;
    script.onload = () => {
      if (!window.Razorpay) return fail();
      window.clearTimeout(timeout);
      resolve(window.Razorpay);
    };
    document.head.append(script);
  }).catch((cause: unknown) => {
    checkoutScript = undefined;
    throw cause;
  });
  return checkoutScript;
}

async function post<T>(path: string, input: object, fallback: string): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).catch(() => { throw new Error(fallback); });
  const result = await response.json().catch(() => null) as
    { success: true; data: T } | { success: false; error: string } | null;
  if (response.ok && result?.success) return result.data;
  throw new Error(result?.success === false ? result.error : fallback);
}

type PaymentState =
  | { phase: "idle" | "opening" | "checkout" | "verifying" | "paid" }
  | { phase: "retry"; message: string }
  | { phase: "pending"; message: string; response: PaymentCallback };

export function PaymentCheckout({ scope, restaurantName, feedbackPath }: {
  scope: OrderScope;
  restaurantName: string;
  feedbackPath: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<PaymentState>({ phase: "idle" });
  const busy = useRef(false);

  async function confirm(response: PaymentCallback) {
    const fallback = "Could not confirm your payment. Check its status again.";
    setState({ phase: "verifying" });
    try {
      const result = await post<{ status: "paid" | "pending" | "failed" }>("/api/payments/verify", { ...response, ...scope }, fallback);
      if (result.status === "paid") {
        setState({ phase: "paid" });
        router.replace(feedbackPath);
      } else if (result.status === "pending") {
        setState({ phase: "pending", response, message: "Razorpay is confirming your payment. You can check its status here." });
      } else {
        setState({ phase: "retry", message: "Payment failed. You can try again." });
      }
    } catch (cause) {
      setState({ phase: "pending", response, message: cause instanceof Error ? cause.message : fallback });
    } finally {
      busy.current = false;
      router.refresh();
    }
  }

  async function pay() {
    if (busy.current) return;
    busy.current = true;
    if (state.phase === "pending") {
      await confirm(state.response);
      return;
    }

    const fallback = "Could not start checkout. Try again.";
    setState({ phase: "opening" });
    try {
      const Razorpay = await loadCheckout();
      const order = await post<CheckoutOrder>("/api/payments/create", scope, fallback);
      let finished = false;

      function finishWithRetry(message: string) {
        if (finished) return;
        finished = true;
        busy.current = false;
        setState({ phase: "retry", message });
      }

      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.razorpayOrderId,
        amount: order.amount,
        currency: order.currency,
        name: restaurantName,
        theme: { color: brand.checkoutAccent },
        retry: { enabled: false },
        handler: (response) => {
          if (finished) return;
          finished = true;
          void confirm(response);
        },
        modal: { ondismiss: () => finishWithRetry("Checkout closed. You can reopen it when you’re ready.") },
      });
      checkout.on("payment.failed", () => {
        if (finished) return;
        finishWithRetry("Payment failed. You can try again.");
        checkout.close();
      });
      setState({ phase: "checkout" });
      checkout.open();
    } catch (cause) {
      busy.current = false;
      setState({ phase: "retry", message: cause instanceof Error ? cause.message : fallback });
    } finally {
      router.refresh();
    }
  }

  const labels = {
    idle: "Pay now",
    opening: "Opening checkout…",
    checkout: "Checkout open",
    verifying: "Confirming payment…",
    paid: "Payment confirmed",
    retry: "Try again",
    pending: "Check payment status",
  };

  return (
    <div className="space-y-3">
      {state.phase === "retry" && (
        <p role="alert" className="flex items-start gap-2 rounded-control bg-danger-subtle p-3 text-sm text-destructive">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{state.message}
        </p>
      )}
      {state.phase === "pending" && (
        <p role="status" className="flex items-start gap-2 rounded-control bg-info-subtle p-3 text-sm text-info">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{state.message}
        </p>
      )}
      <Button type="button" onClick={pay} className="w-full" aria-busy={state.phase === "opening" || state.phase === "verifying"}
        disabled={state.phase !== "idle" && state.phase !== "retry" && state.phase !== "pending"}
      >
        <span key={state.phase} className={state.phase === "paid" ? "motion-fade" : undefined}>{labels[state.phase]}</span>
      </Button>
      <p className="flex items-center justify-center gap-1.5 text-center text-sm text-muted-foreground">
        <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" /> Secure checkout by Razorpay
      </p>
    </div>
  );
}
