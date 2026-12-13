import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from "next/constants";
import { getEnv } from "./src/lib/env";
import { dishImagePath } from "./src/lib/dish-image";
import { menuImageHosts } from "./src/lib/menu-image-hosts";

const config: NextConfig = {
  agentRules: false,
  poweredByHeader: false,
  serverExternalPackages: ["@react-pdf/renderer"],
  outputFileTracingIncludes: { "/**/receipt/pdf": ["./public/fonts/noto-sans-*.woff"] },
  images: {
    localPatterns: [{ pathname: "**", search: "" }, { pathname: `${dishImagePath}*` }],
    remotePatterns: menuImageHosts.map((hostname) => ({ protocol: "https", hostname, port: "" })),
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};

export default function nextConfig(phase: string) {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD || phase === PHASE_PRODUCTION_SERVER) getEnv();
  return config;
}
