import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export default auth((request) => {
  const { pathname } = request.nextUrl;
  const user = request.auth?.user;

  if (pathname === "/login" || pathname === "/signup") {
    if (user) {
      return NextResponse.redirect(new URL(user.role === "ADMIN" ? "/admin/dashboard" : "/", request.url));
    }
  } else if (!user || user.role !== "ADMIN") {
    return NextResponse.redirect(new URL(user ? "/" : "/login", request.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/admin/:path*", "/login", "/signup"],
};
