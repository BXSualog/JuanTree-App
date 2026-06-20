import crypto from "crypto";

export function generatePartnerToken(): string {
  return crypto.randomBytes(32).toString("hex");
}
