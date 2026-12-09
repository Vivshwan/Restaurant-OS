import { z } from "zod";

const required = z.string().trim().min(1, "Required");
const optional = z.preprocess((value) => value === "" ? undefined : value, required.optional());
const webUrl = required.pipe(z.url({ protocol: /^https?$/ }));
const optionalWebUrl = z.preprocess((value) => value === "" ? undefined : value, webUrl.optional());
const razorpayKey = required.pipe(z.string().regex(/^rzp_(test|live)_[a-zA-Z0-9]+$/, "Use a Razorpay test or live key ID"));
const envFlag = optional.pipe(z.enum(["true", "false"]).optional()).transform((value) => value === "true");
const otpProvider = optional.pipe(z.enum(["mock", "msg91"]).optional());

const schema = z.object({
  DATABASE_URL: required.pipe(z.url({ protocol: /^postgres(?:ql)?$/ })),
  DIRECT_DATABASE_URL: optional.pipe(z.url({ protocol: /^postgres(?:ql)?$/ }).optional()),
  AUTH_SECRET: required,
  AUTH_URL: optionalWebUrl,
  NEXTAUTH_URL: optionalWebUrl,
  NEXT_PUBLIC_APP_URL: z.preprocess((value) => typeof value === "string" ? value.trim() : value, optionalWebUrl),
  RAZORPAY_KEY_ID: razorpayKey,
  NEXT_PUBLIC_RAZORPAY_KEY_ID: razorpayKey,
  RAZORPAY_KEY_SECRET: required,
  RAZORPAY_WEBHOOK_SECRET: required,
  GROQ_API_KEY: required,
  AI_MODEL: required,
  UPSTASH_REDIS_REST_URL: optional.pipe(z.url({ protocol: /^https$/ }).optional()),
  UPSTASH_REDIS_REST_TOKEN: optional,
  OTP_PROVIDER: otpProvider,
  OTP_SHOW_DEMO_CODE: envFlag,
  ALLOW_MOCK_OTP: envFlag,
  MSG91_AUTH_KEY: optional,
  MSG91_TEMPLATE_ID: optional,
  MSG91_SENDER_ID: optional,
}).superRefine((settings, ctx) => {
  if (process.env.NODE_ENV === "production" && !settings.OTP_PROVIDER) {
    ctx.addIssue({ code: "custom", path: ["OTP_PROVIDER"], message: "Set the SMS provider to msg91, or explicitly configure mock mode" });
  }
  if (process.env.NODE_ENV === "production" && settings.OTP_PROVIDER === "mock" && !settings.ALLOW_MOCK_OTP) {
    ctx.addIssue({ code: "custom", path: ["ALLOW_MOCK_OTP"], message: "Set to true to allow the mock provider in production" });
  }
  if (settings.OTP_PROVIDER === "msg91") {
    for (const key of ["MSG91_AUTH_KEY", "MSG91_TEMPLATE_ID"] as const) {
      if (!settings[key]) ctx.addIssue({ code: "custom", path: [key], message: "Required when OTP_PROVIDER=msg91" });
    }
  }
  if (!settings.AUTH_URL && !settings.NEXTAUTH_URL) {
    ctx.addIssue({ code: "custom", path: ["AUTH_URL or NEXTAUTH_URL"], message: "Set one authentication URL" });
  }
  if (settings.RAZORPAY_KEY_ID !== settings.NEXT_PUBLIC_RAZORPAY_KEY_ID) {
    ctx.addIssue({ code: "custom", path: ["NEXT_PUBLIC_RAZORPAY_KEY_ID"], message: "Must match RAZORPAY_KEY_ID" });
  }
  if (Boolean(settings.UPSTASH_REDIS_REST_URL) !== Boolean(settings.UPSTASH_REDIS_REST_TOKEN)) {
    ctx.addIssue({ code: "custom", path: [settings.UPSTASH_REDIS_REST_URL ? "UPSTASH_REDIS_REST_TOKEN" : "UPSTASH_REDIS_REST_URL"],
      message: "Set both Upstash variables or leave both empty" });
  }
});

let settings: z.infer<typeof schema> | undefined;

export function getEnv() {
  if (settings) return settings;
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues.map(({ path, message }) => `  - ${path.join(".")} (${message})`);
    const authUrl = process.env.AUTH_URL?.trim() || process.env.NEXTAUTH_URL?.trim();
    if (!authUrl && !result.error.issues.some(({ path }) => path[0] === "AUTH_URL or NEXTAUTH_URL")) {
      issues.push("  - AUTH_URL or NEXTAUTH_URL (Set one authentication URL)");
    }
    throw new Error(`Invalid Restaurant-OS environment\n${issues.join("\n")}`);
  }
  if (process.env.NODE_ENV === "production" && result.data.OTP_PROVIDER === "mock") {
    console.warn("Mock phone OTP is enabled in production. SMS delivery is disabled.");
  }
  return settings = result.data;
}
