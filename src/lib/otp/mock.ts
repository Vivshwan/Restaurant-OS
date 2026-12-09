import type { OtpProvider } from "./provider";

export const mockOtp: OtpProvider = {
  async sendOtp(_phone, code) {
    if (process.env.NODE_ENV === "development") console.info("Development phone OTP", code);
  },
};
