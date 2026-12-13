export const requirePhoneVerification = true;
export const requirePhoneAt: "entry" | "checkout" = process.env.PHONE_VERIFICATION_AT === "checkout" ? "checkout" : "entry";
export const customerSessionSeconds = 30 * 24 * 60 * 60;
