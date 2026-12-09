import type { Role } from "@/generated/prisma/enums";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role: Role;
    phoneVerified: boolean;
  }

  interface Session {
    user: DefaultSession["user"] & { id: string; role: Role; phoneVerified: boolean };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
    phoneVerified?: boolean;
    customerExpiresAt?: number;
  }
}
