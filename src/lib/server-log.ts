import "server-only";

export function logServerError(operation: string, cause: unknown) {
  const details: Record<string, string | number> = {};
  if (cause instanceof Error && /^[a-z][a-z0-9_]{0,63}$/i.test(cause.name)) details.type = cause.name;
  if (typeof cause === "object" && cause) {
    if ("code" in cause && typeof cause.code === "string" && /^[A-Z0-9_]{1,32}$/.test(cause.code)) details.code = cause.code;
    if ("statusCode" in cause && typeof cause.statusCode === "number") details.status = cause.statusCode;
    if ("details" in cause && typeof cause.details === "object" && cause.details &&
        "status" in cause.details && typeof cause.details.status === "number") details.status = cause.details.status;
  }
  console.error(operation, details);
}
