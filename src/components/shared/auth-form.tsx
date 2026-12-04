"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Eye, EyeOff } from "lucide-react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { loginSchema, signupSchema } from "@/validations/auth";
import { Loader } from "./loader";

const loginFormSchema = loginSchema.extend(signupSchema.pick({ name: true, phone: true }).partial().shape);
type AuthFields = z.input<typeof loginFormSchema>;
type AuthField = {
  name: keyof AuthFields;
  label: string;
  type?: "email" | "password" | "tel";
  autoComplete: string;
};

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const isSignup = mode === "signup";
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const form = useForm<AuthFields>({
    resolver: zodResolver(isSignup ? signupSchema : loginFormSchema),
    defaultValues: isSignup
      ? { name: "", email: "", phone: "", password: "" }
      : { email: "", password: "" },
  });
  const { isSubmitting } = form.formState;
  const title = isSignup ? "Create account" : "Log in";

  const fields: AuthField[] = [
    ...(isSignup ? [{ name: "name", label: "Name", autoComplete: "name" } as const] : []),
    { name: "email", label: "Email address", type: "email", autoComplete: "email" },
    ...(isSignup ? [{ name: "phone", label: "Phone (optional)", type: "tel", autoComplete: "tel" } as const] : []),
    { name: "password", label: "Password", type: "password", autoComplete: isSignup ? "new-password" : "current-password" },
  ];

  async function submit(values: AuthFields) {
    setSubmitError(null);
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
      window.location.replace("/login");
    } catch {
      setSubmitError("The request failed. Check your connection and try again.");
    }
  }

  return (
    <Card>
      <CardHeader className="gap-2 px-5 pt-6 pb-5 sm:px-8 sm:pt-8 sm:pb-6">
        <h1 className="font-display text-display text-primary">{title}</h1>
        <CardDescription>
          {isSignup ? "Set up your account for ordering at the table." : "Use your email address and password to continue."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-5 pb-5 sm:px-8 sm:pb-6">
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(submit, () => setSubmitError(null))}
            className="space-y-4" aria-busy={isSubmitting}>
            {fields.map(({ name, label, type, autoComplete }) => (
              <FormField key={name} control={form.control} name={name} render={({ field }) => (
                <FormItem className="gap-1.5">
                  <FormLabel>{label}</FormLabel>
                  {name === "password" ? (
                    <div className="relative">
                      <FormControl>
                        <Input {...field} className="pr-24" type={passwordVisible ? "text" : "password"} autoComplete={autoComplete} required />
                      </FormControl>
                      <Button
                        type="button"
                        variant="quiet"
                        className="absolute inset-y-0 right-0 gap-1.5 px-2.5 focus-visible:-outline-offset-2"
                        onClick={() => setPasswordVisible(!passwordVisible)}
                        aria-label={passwordVisible ? "Hide password" : "Show password"}
                      >
                        {passwordVisible
                          ? <EyeOff className="size-4" aria-hidden="true" />
                          : <Eye className="size-4" aria-hidden="true" />}
                        {passwordVisible ? "Hide" : "Show"}
                      </Button>
                    </div>
                  ) : (
                    <FormControl>
                      <Input {...field} type={type ?? "text"} autoComplete={autoComplete} required={name !== "phone"} />
                    </FormControl>
                  )}
                  <FormMessage />
                </FormItem>
              )} />
            ))}
            {submitError && (
              <p id="account-submit-error" role="alert" className="flex items-start gap-2 rounded-control bg-danger-subtle px-3 py-2 text-sm text-destructive">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {submitError}
              </p>
            )}
            <Button className="w-full" type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader label={isSignup ? "Creating account" : "Logging in"} /> : title}
            </Button>
          </form>
        </Form>
        <p className="flex flex-wrap items-center justify-center gap-x-2 border-t border-border pt-2 text-center text-sm text-muted-foreground">
          {isSignup ? "Already have an account?" : "New to Restaurant-OS?"}
          <Link className="inline-flex min-h-11 min-w-11 items-center rounded-control font-semibold text-accent underline underline-offset-4" href={isSignup ? "/login" : "/signup"}>
            {isSignup ? "Log in" : "Create account"}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
