import type { OtpProvider } from "./provider";

export function msg91Otp(authKey: string, templateId: string, senderId?: string): OtpProvider {
  async function request(endpoint: string, body: object) {
    const response = await fetch(`https://control.msg91.com/api/v5/${endpoint}`, {
      method: "POST",
      headers: { authkey: authKey, Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("MSG91 request failed.");
    return response.json();
  }

  let senderCheck: Promise<void> | undefined;
  async function checkSender(expected: string) {
    const result: { data?: { active_status: string; sender_id: string }[] } =
      await request("sms/getTemplateVersions", { template_id: templateId });
    const active = Array.isArray(result.data) ? result.data.filter((version) => String(version.active_status) === "1") : [];
    if (!active.length || active.some((version) => version.sender_id !== expected)) {
      throw new Error("MSG91 sender does not match the active SMS template.");
    }
  }

  return {
    async sendOtp(phone, code) {
      // The Flow API uses the sender bound to the approved SMS template.
      if (senderId) {
        senderCheck ??= checkSender(senderId).catch((cause) => { senderCheck = undefined; throw cause; });
        await senderCheck;
      }
      const result: { type?: string } = await request("flow", {
        template_id: templateId,
        recipients: [{ mobiles: phone.slice(1), VAR1: code }],
      });
      if (result.type !== "success") throw new Error("MSG91 did not accept the SMS.");
    },
  };
}
