"use client";

import { ArrowRight, Smartphone } from "lucide-react";
import { signIn } from "next-auth/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { indianPhoneError, maskIndianPhone, normalizeIndianPhone } from "@/lib/phone";
import { MAX_GUEST_NAME_LENGTH } from "@/validations/order";

const verificationErrors: Record<string, string> = {
  otp_invalid: "That code could not be verified. Check it and try again.",
  otp_expired: "This code has expired. Request a new code.",
  otp_locked: "Too many incorrect attempts. Request a new code.",
};

export function PhoneVerification({ initialName, onVerified, onBack, refreshing = false }: {
  initialName: string;
  onVerified: (maskedPhone: string, name: string) => void;
  onBack?: () => void;
  refreshing?: boolean;
}) {
  const atEntry = !onBack;
  const [number, setNumber] = useState("");
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const numberInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pending) return;
    if (phone) codeInput.current?.focus();
    else if (!atEntry) numberInput.current?.focus();
  }, [atEntry, pending, phone]);

  useEffect(() => {
    if (!resendAt) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    const id = window.setInterval(tick, 250);
    const stop = window.setTimeout(() => { tick(); window.clearInterval(id); }, Math.max(0, resendAt - Date.now()));
    return () => { window.clearInterval(id); window.clearTimeout(stop); };
  }, [resendAt]);

  async function send() {
    const normalized = phone ?? normalizeIndianPhone(number);
    if (!normalized) {
      setError(indianPhoneError);
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: normalized }),
        cache: "no-store",
      });
      const body = await response.json() as { data?: { resendAfter: number; demoCode?: string }; error?: string };
      const wait = body.data?.resendAfter ?? Number(response.headers.get("Retry-After"));
      if (wait > 0) {
        setResendAt(Date.now() + wait * 1000);
        setRemaining(wait);
      }
      if (!response.ok || !body.data) throw new Error(body.error ?? "Could not send a code. Try again.");
      setPhone(normalized);
      setCode("");
      setDemoCode(body.data.demoCode);
    } catch (cause) {
      setError(cause instanceof Error && !(cause instanceof SyntaxError) ? cause.message : "Could not send a code. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!phone) {
      await send();
      return;
    }
    if (code.length !== 6) {
      setError("Enter the six-digit code.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const result = await signIn("phone-otp", { phone, code, name: name.trim(), redirect: false });
      if (!result?.ok || result.error) {
        setError(verificationErrors[result?.code ?? ""] ?? "Could not verify your phone. Try again.");
        return;
      }
      onVerified(maskIndianPhone(phone), name.trim());
    } catch {
      setError("Could not verify your phone. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className={atEntry ? undefined : "min-h-0 overflow-y-auto overscroll-contain px-5 py-4"}
      aria-busy={pending || refreshing}>
      <fieldset className="space-y-4" disabled={pending || refreshing}>
        <div className={atEntry ? "space-y-3 rounded-surface border border-border bg-card p-4 sm:p-5" : "space-y-4"}>
          {atEntry && <div className="space-y-2">
            <Smartphone aria-hidden="true" className="size-6 text-primary" strokeWidth={1.6} />
            <h2 className="text-lg font-semibold text-primary">{phone ? "Enter your verification code" : "Verify your mobile number"}</h2>
            {!phone && <p className="text-sm text-muted-foreground">Enter your mobile number to access the menu, place orders, and view your bill.</p>}
          </div>}
          {phone ? (
            <>
              <p className="text-sm">Enter the code for {maskIndianPhone(phone)}.</p>
              {demoCode && <p role="status" className="rounded-control border border-border bg-muted p-3 text-sm">
                Demo mode: your code is {demoCode} (SMS is not enabled)
              </p>}
              <Label className="grid gap-2">
                <span>Six-digit verification code</span>
                <span className="group relative block">
                  <input ref={codeInput} inputMode="numeric" autoComplete="one-time-code" value={code}
                    className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    onPaste={(event) => {
                      event.preventDefault();
                      setCode(event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6));
                    }}
                  />
                  <span aria-hidden="true" className="grid grid-cols-6 gap-1.5 rounded-control group-focus-within:ring-2 group-focus-within:ring-ring">
                    {Array.from({ length: 6 }, (_, index) => (
                      <span key={index} className="grid min-h-12 place-items-center rounded-control border border-control-border text-lg font-semibold">
                        {code[index]}
                      </span>
                    ))}
                  </span>
                </span>
              </Label>
            </>
          ) : (
            <>
              <Label className="grid gap-2">
                <span className={atEntry ? "sr-only" : undefined}>Mobile number</span>
                <span className={atEntry ? "flex items-center gap-3 rounded-control border border-control-border bg-muted px-3 focus-within:ring-2 focus-within:ring-ring" : "flex items-center gap-2"}>
                  <span aria-hidden="true" className={atEntry ? "shrink-0 border-r border-control-border pr-3 text-sm font-semibold" : "font-semibold"}>+91</span>
                  <Input ref={numberInput} className={atEntry ? "min-h-11 border-0 bg-transparent px-0 focus-visible:outline-none" : "min-h-11"} type="tel" inputMode="numeric" autoComplete="tel-national"
                    maxLength={16} value={number} onChange={(event) => setNumber(event.target.value)}
                    placeholder="10-digit mobile number" />
                </span>
              </Label>
              <p className="text-sm text-muted-foreground">We send a one-time code by SMS. Your number is used only for your orders.</p>
            </>
          )}
          {!atEntry && <Label className="grid gap-2">
            <span>Name (optional)</span>
            <Input className="min-h-11" autoComplete="name" value={name} maxLength={MAX_GUEST_NAME_LENGTH}
              onChange={(event) => setName(event.target.value)} />
          </Label>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <Button type="submit" className="min-h-11 w-full" disabled={!phone && remaining > 0}>
          {refreshing ? "Opening menu…" : pending ? (phone ? "Checking code…" : "Sending code…") :
            phone ? (atEntry ? "Verify and view menu" : "Verify and place order") : (atEntry ? "Send verification code" : "Send code")}
          {atEntry && <ArrowRight aria-hidden="true" className="size-4" />}
        </Button>
        <div className="flex flex-wrap gap-2">
          {phone && <>
            <Button type="button" variant="outline" className="min-h-11" disabled={remaining > 0} onClick={() => void send()}>
              {remaining ? `Resend in ${remaining}s` : "Resend code"}
            </Button>
            <Button type="button" variant="quiet" className="min-h-11" onClick={() => {
              setPhone(null);
              setNumber("");
              setCode("");
              setDemoCode(undefined);
              setError("");
              setResendAt(0);
              setRemaining(0);
            }}>Change number</Button>
          </>}
          {onBack && <Button type="button" variant="quiet" className="min-h-11" onClick={onBack}>Back to cart</Button>}
        </div>
      </fieldset>
    </form>
  );
}
