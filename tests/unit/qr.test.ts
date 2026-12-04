import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { headers } from "next/headers";
import { getBaseUrl } from "@/lib/qr";

vi.mock("next/headers", () => ({ headers: vi.fn() }));
const requestHeaders = vi.mocked(headers);

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", undefined);
  requestHeaders.mockReset();
  requestHeaders.mockResolvedValue(new Headers());
});

afterEach(() => vi.unstubAllEnvs());

test("uses the current configured URL and strips trailing slashes", async () => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", " https://menu.example.test/// ");
  await expect(getBaseUrl()).resolves.toBe("https://menu.example.test");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://updated.example.test");
  await expect(getBaseUrl()).resolves.toBe("https://updated.example.test");
  expect(requestHeaders).not.toHaveBeenCalled();
});

test("uses the forwarded address when the configured URL is blank", async () => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", " ");
  requestHeaders.mockResolvedValue(new Headers({
    "x-forwarded-proto": "https, http",
    "x-forwarded-host": "menu.example.test, proxy.example.test",
    host: "localhost:3000",
  }));
  await expect(getBaseUrl()).resolves.toBe("https://menu.example.test");
});

test("uses the request host when the configured and forwarded hosts are local in production", async () => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
  requestHeaders.mockResolvedValue(new Headers({
    "x-forwarded-host": "127.0.0.1:3000",
    host: "menu.example.test",
  }));
  await expect(getBaseUrl()).resolves.toBe("https://menu.example.test");
});

test("throws when production has no usable address", async () => {
  requestHeaders.mockResolvedValue(new Headers({ host: "[::1]:3000" }));
  await expect(getBaseUrl()).rejects.toThrow("Cannot generate table QR codes");
});

test("allows a local request host in development", async () => {
  vi.stubEnv("NODE_ENV", "development");
  requestHeaders.mockResolvedValue(new Headers({ host: "localhost:3000" }));
  await expect(getBaseUrl()).resolves.toBe("http://localhost:3000");
});
