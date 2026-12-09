import { compare } from "bcryptjs";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { customerSessionSeconds } from "@/config/auth";
import { verifyOtp, type OtpFailure } from "@/lib/otp/challenge";
import { prisma } from "@/lib/prisma";
import { logServerError } from "@/lib/server-log";
import { loginSchema } from "@/validations/auth";
import { otpVerifySchema } from "@/validations/otp";

// Spend comparable bcrypt time when an email is absent.
const dummyHash = "$2b$12$gTpeLlcj8yOFNZaNeZhXmO5bVDJpSbPFYIHFIfIp7UHHAk3Ugdv8S";

class PhoneOtpSignin extends CredentialsSignin {
  constructor(code: OtpFailure) {
    super();
    this.code = code;
  }
}

async function currentCustomerId(): Promise<string | undefined> {
  const user = (await auth())?.user;
  return user?.role === "CUSTOMER" ? user.id : undefined;
}

export const { handlers, auth, signOut } = NextAuth({
  pages: { signIn: "/login" },
  logger: {
    error(cause) { logServerError("Authentication failed", cause); },
    warn(code) { logServerError("Authentication warning", { code }); },
  },
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(input) {
        const parsed = loginSchema.safeParse(input);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const user = await prisma.user.findUnique({
          where: { email },
          select: { id: true, name: true, email: true, role: true, passwordHash: true, phoneVerifiedAt: true },
        });

        const passwordMatches = await compare(password, user?.passwordHash ?? dummyHash);
        if (!user?.passwordHash || !passwordMatches) return null;

        return { id: user.id, name: user.name, email: user.email, role: user.role, phoneVerified: Boolean(user.phoneVerifiedAt) };
      },
    }),
    Credentials({
      id: "phone-otp",
      name: "Phone verification",
      credentials: { phone: {}, code: {}, name: {} },
      async authorize(input) {
        const parsed = otpVerifySchema.safeParse(input);
        if (!parsed.success) throw new PhoneOtpSignin("otp_invalid");
        const { phone, code, name } = parsed.data;
        let result: Awaited<ReturnType<typeof verifyOtp>>;
        try {
          result = await verifyOtp(phone, code, name, await currentCustomerId());
        } catch (cause) {
          logServerError("Phone OTP verification failed", cause);
          throw new PhoneOtpSignin("otp_invalid");
        }
        if (result.failure) throw new PhoneOtpSignin(result.failure);
        return result.user;
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) {
        token.id = user.id;
        token.role = user.role;
        token.phoneVerified = user.phoneVerified;
        if (user.role === "CUSTOMER") token.customerExpiresAt = Date.now() + customerSessionSeconds * 1000;
      }
      if (token.role === "CUSTOMER" && token.customerExpiresAt) {
        if (Date.now() >= token.customerExpiresAt) return null;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      session.user.phoneVerified = token.phoneVerified === true;
      if (token.role === "CUSTOMER" && token.customerExpiresAt) {
        return { ...session, expires: new Date(Math.min(Date.parse(session.expires), token.customerExpiresAt)).toISOString() };
      }
      return session;
    },
  },
});
