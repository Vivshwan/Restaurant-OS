import "server-only";

export const aiModel = process.env.AI_MODEL?.trim() || "openai/gpt-oss-20b";

export class AiError extends Error {
  constructor(
    readonly code: "AUTH" | "RATE_LIMIT" | "TIMEOUT" | "UNAVAILABLE",
    message: string,
    readonly details: { status?: number; retryAfter?: number; cause?: unknown } = {},
  ) {
    super(message, { cause: details.cause });
    this.name = "AiError";
  }
}

function retryAfterSeconds(value: string | null) {
  if (!value) return undefined;
  const seconds = /^\d+$/.test(value) ? Number(value) : Math.ceil((Date.parse(value) - Date.now()) / 1000);
  return Number.isSafeInteger(seconds) && seconds >= 0 ? seconds : undefined;
}

export async function generateJson(systemPrompt: string, userContent: string, remainingMs = 30000): Promise<unknown> {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) throw new AiError("AUTH", "AI service is not configured correctly.", { cause: "GROQ_API_KEY is missing." });
  if (remainingMs <= 0) throw new AiError("TIMEOUT", "The AI request timed out. Try again.");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.min(30000, remainingMs));
  try {
    console.info("AI call made");
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: aiModel,
        messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userContent }],
        response_format: { type: "json_object" },
        temperature: 0.2,
        max_completion_tokens: 4096,
      }),
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      const status = response.status;
      if (status === 401 || status === 403 || status === 404) {
        throw new AiError("AUTH", "AI service is not configured correctly.", { status });
      }
      if (status === 429) {
        const retryAfter = retryAfterSeconds(response.headers.get("retry-after"));
        const seconds = retryAfter ?? 0;
        const wait = seconds > 0 ? `Try again in ${seconds} ${seconds === 1 ? "second" : "seconds"}.` : "Try again shortly.";
        throw new AiError("RATE_LIMIT", `The AI service is rate limited. ${wait}`, { status, retryAfter });
      }
      // Groq may respond with a JSON-generation error rather than returning malformed content.
      if (status === 400) {
        const body: unknown = await response.json().catch(() => null);
        if (typeof body === "object" && body && "error" in body && typeof body.error === "object" &&
            body.error && "code" in body.error && body.error.code === "json_validate_failed") return undefined;
        throw new AiError("AUTH", "AI service is not configured correctly.", { status });
      }
      throw new AiError("UNAVAILABLE", "The AI service is temporarily unavailable. Try again shortly.", { status });
    }

    const result = await response.json() as { choices?: { message?: { content?: unknown } }[] } | null;
    const content = result?.choices?.[0]?.message?.content;
    if (typeof content !== "string") return undefined;
    try {
      return JSON.parse(content) as unknown;
    } catch {
      return undefined;
    }
  } catch (cause) {
    if (controller.signal.aborted) throw new AiError("TIMEOUT", "The AI request timed out. Try again.");
    if (cause instanceof AiError) throw cause;
    if (cause instanceof SyntaxError) return undefined;
    // Do not attach transport errors, which may contain request headers.
    throw new AiError("UNAVAILABLE", "The AI service is temporarily unavailable. Try again shortly.", {
      cause: cause instanceof Error ? cause.name : "Transport failure",
    });
  } finally {
    clearTimeout(timeout);
  }
}
