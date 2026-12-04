import { compare } from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { logServerError } from "@/lib/server-log";
import { loginSchema } from "@/validations/auth";

// Spend comparable bcrypt time when an email is absent.
const dummyHash = "$2b$12$gTpeLlcj8yOFNZaNeZhXmO5bVDJpSbPFYIHFIfIp7UHHAk3Ugdv8S";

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
          select: { id: true, name: true, email: true, role: true, passwordHash: true },
        });

        const passwordMatches = await compare(password, user?.passwordHash ?? dummyHash);
        if (!user || !passwordMatches) return null;

        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      return session;
    },
  },
});
