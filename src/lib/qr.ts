import "server-only";
import { headers } from "next/headers";

function parseBaseUrl(value: string | undefined) {
  const url = value ? URL.parse(value) : null;
  if (!url || !["http:", "https:"].includes(url.protocol) || url.search || url.hash || url.username || url.password) {
    return null;
  }

  const hostname = url.hostname.replace(/\.$/, "");
  const local = hostname === "localhost" || hostname.endsWith(".localhost") || /^127(?:\.\d{1,3}){3}$/.test(hostname)
    || ["0.0.0.0", "[::]", "[::1]"].includes(hostname);
  if (process.env.NODE_ENV === "production" && local) return null;

  return url.href.replace(/\/+$/, "");
}

export async function getBaseUrl() {
  // Read the server environment at request time to avoid Next.js inlining this public variable.
  const configuredUrl: string | undefined = Reflect.get(process.env, "NEXT_PUBLIC_APP_URL");
  const configured = parseBaseUrl(configuredUrl?.trim());
  if (configured) return configured;

  const requestHeaders = await headers();
  const protocol = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
    || (process.env.NODE_ENV === "production" ? "https" : "http");

  for (const header of ["x-forwarded-host", "host"]) {
    const host = requestHeaders.get(header)?.split(",")[0]?.trim();
    if (host && !/[\s/\\?#@]/.test(host) && (protocol === "http" || protocol === "https")) {
      const address = parseBaseUrl(`${protocol}://${host}`);
      if (address) return address;
    }
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Cannot generate table QR codes: set NEXT_PUBLIC_APP_URL to a public HTTP(S) URL or forward the public request host.");
  }

  return null;
}
