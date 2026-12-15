"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronRight, CircleAlert, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, UserRound, type LucideIcon } from "lucide-react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { HomeMark } from "@/components/shared/home-mark";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { loginSchema, signupSchema } from "@/validations/auth";
import { brand } from "@/config/brand";

const loginFormSchema = loginSchema.extend(signupSchema.pick({ name: true }).partial().shape);
type AuthFields = z.input<typeof loginFormSchema>;
type AuthField = {
  name: keyof AuthFields;
  label: string;
  type?: "email" | "password";
  autoComplete: string;
  placeholder: string;
  icon: LucideIcon;
};

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const safe = useMotionSafe();
  const [success, setSuccess] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const card = useRef<HTMLElement>(null);
  const isSignup = mode === "signup";
  const submissionInFlight = useRef(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const form = useForm<AuthFields>({
    resolver: zodResolver(isSignup ? signupSchema : loginFormSchema),
    defaultValues: isSignup
      ? { name: "", email: "", password: "" }
      : { email: "", password: "" },
  });
  const { isSubmitting } = form.formState;
  useEffect(() => {
    if (!safe || !submitError || !card.current) return;
    const shake = card.current.animate([0, -4, 4, -4, 4, 0].map((x) => ({ transform: "translateX(" + x + "px)" })), {
      duration: 280, easing: "ease-in-out",
    });
    return () => shake.cancel();
  }, [attempt, safe, submitError]);
  const submitLabel = isSignup ? "Create account" : "Log in";

  const fields: AuthField[] = [
    ...(isSignup ? [{ name: "name", label: "Name", autoComplete: "name", placeholder: "Enter your full name", icon: UserRound } as const] : []),
    { name: "email", label: "Email address", type: "email", autoComplete: "email", placeholder: "Enter your email address", icon: Mail },
    { name: "password", label: "Password", type: "password", autoComplete: isSignup ? "new-password" : "current-password",
      placeholder: "Enter your password", icon: LockKeyhole },
  ];

  async function showSuccess() {
    setSuccess(true);
    if (safe) await new Promise<void>((resolve) => window.setTimeout(resolve, 140));
  }

  async function submit(values: AuthFields) {
    setSubmitError(null);
    setAttempt((value) => value + 1);
    try {
      if (isSignup) {
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null) as { error?: string } | null;
          setSubmitError(body?.error ?? "Could not create your account. Try again.");
          return;
        }
        toast.success("Account created. Log in to continue.");
        await showSuccess();
        router.replace("/login");
        return;
      }

      const result = await signIn("credentials", {
        email: values.email, password: values.password, redirect: false, redirectTo: "/login",
      });
      if (!result?.ok || result.error) {
        if (result?.code === "rate_limited") setSubmitError("Too many login attempts. Try again shortly.");
        else setSubmitError(result?.error === "CredentialsSignin"
          ? "That email and password don’t match. Check both and try again."
          : "Could not log in. Try again.");
        return;
      }
      await showSuccess();
      window.location.replace("/login");
    } catch {
      setSuccess(false);
      setSubmitError("The request failed. Check your connection and try again.");
    }
  }

  return (
    <Card ref={card} aria-labelledby="auth-heading" className="auth-card space-y-5 rounded-overlay border-control-border p-5 shadow-[0_0_42px_var(--glow-soft)] sm:p-7">
      <header className="space-y-3">
        <p className="flex items-center gap-2 text-sm text-accent-text">
          <HomeMark className="size-6" />
          <span>Restaurant-OS <span aria-hidden="true">·</span> {brand.name}</span>
        </p>
        <div className="space-y-1">
          <h1 id="auth-heading" className="font-display text-[2.2rem] leading-tight font-semibold text-accent-text sm:text-[2.65rem]">
            {isSignup ? "Create account" : "Welcome back"}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {isSignup ? "Set up your account for ordering at the table." : "Log in to your account."}
          </p>
        </div>
      </header>
      <Form {...form}>
        <form noValidate
          onSubmit={async (event) => {
            event.preventDefault();
            if (submissionInFlight.current || success) return;
            submissionInFlight.current = true;
            try {
              await form.handleSubmit(submit, () => setSubmitError(null))(event);
            } finally {
              submissionInFlight.current = false;
            }
          }}
          className="space-y-3.5"
          aria-describedby={submitError ? "account-submit-error" : undefined}
          aria-busy={isSubmitting}>
          {fields.map(({ name, label, type, autoComplete, placeholder, icon: Icon }) => (
            <FormField key={name} control={form.control} name={name} render={({ field }) => {
              const isPassword = name === "password";
              const hasPasswordHint = isSignup && isPassword;
              return (
                <FormItem className="gap-1.5">
                  <FormLabel className="text-sm text-accent-text">{label}</FormLabel>
                  <div className="relative">
                    <Icon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-accent-text" />
                    <FormControl aria-describedby={hasPasswordHint ? "signup-password-hint" : undefined}>
                      <Input {...field}
                        className={isPassword ? "bg-muted pr-22 pl-10" : "bg-muted pl-10"}
                        type={isPassword && passwordVisible ? "text" : type ?? "text"}
                        autoComplete={autoComplete} placeholder={placeholder} required />
                    </FormControl>
                    {isPassword && (
                      <Button
                        type="button"
                        variant="quiet"
                        className="absolute inset-y-0 right-0 gap-1.5 px-2.5 focus-visible:-outline-offset-2"
                        onClick={() => setPasswordVisible((visible) => !visible)}
                        aria-label={passwordVisible ? "Hide password" : "Show password"}
                        aria-pressed={passwordVisible}
                      >
                        <span aria-hidden="true" className="grid size-4">
                          {passwordVisible ? <EyeOff key="hide" className="motion-fade size-4" /> : <Eye key="show" className="motion-fade size-4" />}
                        </span>
                        {passwordVisible ? "Hide" : "Show"}
                      </Button>
                    )}
                  </div>
                  {hasPasswordHint && (
                    <p id="signup-password-hint" className="text-sm text-muted-foreground">Use at least 8 characters and at most 72 bytes.</p>
                  )}
                  <FormMessage announce />
                </FormItem>
              );
            }} />
          ))}
          <div aria-live="polite" aria-atomic="true">
            {submitError && <p key={attempt} id="account-submit-error" className="motion-fade flex items-start gap-2 rounded-control bg-danger-subtle px-3 py-2 text-sm text-destructive">
              <span aria-hidden="true" className="mt-0.5 size-4 shrink-0"><CircleAlert className="size-4" /></span>
              {submitError}
            </p>}
          </div>
          <Button className="w-full" type="submit" disabled={isSubmitting || success}>
            {success ? <><Check aria-hidden="true" className="motion-pop size-4" />{isSignup ? "Account created" : "Logged in"}</> : isSubmitting ? (
              <>
                <LoaderCircle className="motion-login-spinner size-4" aria-hidden="true" />
                {isSignup ? "Creating account…" : "Logging in…"}
              </>
            ) : <>{submitLabel}<ChevronRight className="size-4" aria-hidden="true" /></>}
          </Button>
        </form>
      </Form>
      <p className="flex flex-wrap items-center justify-center gap-x-2 border-t border-border pt-2 text-center text-sm text-muted-foreground">
        {isSignup ? "Already have an account?" : "New here?"}
        <Link className="inline-flex min-h-11 min-w-11 items-center rounded-control font-semibold text-accent-text underline underline-offset-4" href={isSignup ? "/login" : "/signup"}>
          {isSignup ? "Log in" : "Create account"}
        </Link>
      </p>
    </Card>
  );
}
