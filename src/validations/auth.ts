import { z } from "zod";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));

// bcrypt only consumes the first 72 bytes, including multibyte characters.
const password = z.string().min(1, "Enter your password.").refine(
  (value) => new TextEncoder().encode(value).length <= 72,
  "Password must be at most 72 bytes."
);

export const loginSchema = z.object({ email, password });

export const signupSchema = loginSchema.extend({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  phone: z.string().trim().max(30).optional(),
  password: password.refine((value) => value.length >= 8, "Use at least 8 characters."),
});
