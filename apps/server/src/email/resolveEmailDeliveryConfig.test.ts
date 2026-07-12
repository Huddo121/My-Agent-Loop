import { describe, expect, it } from "vitest";
import { ProtectedString } from "../utils/ProtectedString";
import { resolveEmailDeliveryConfig } from "./resolveEmailDeliveryConfig";

const baseEnv = {
  SMTP_HOST: undefined,
  SMTP_PORT: 587,
  SMTP_ENCRYPTION: "starttls",
  SMTP_USERNAME: undefined,
  SMTP_PASSWORD: undefined,
  EMAIL_FROM_ADDRESS: undefined,
  EMAIL_FROM_NAME: "My Agent Loop",
} satisfies Parameters<typeof resolveEmailDeliveryConfig>[0];

describe("resolveEmailDeliveryConfig", () => {
  // This is what lets a fresh checkout sign in with no mail provider at all.
  it("falls back to log-only when no SMTP host is set", () => {
    expect(resolveEmailDeliveryConfig(baseEnv)).toEqual({ mode: "log-only" });
  });

  it("uses SMTP once a host and from-address are set", () => {
    const config = resolveEmailDeliveryConfig({
      ...baseEnv,
      SMTP_HOST: "smtp.postmarkapp.com",
      SMTP_USERNAME: "server-token",
      SMTP_PASSWORD: new ProtectedString("server-token"),
      EMAIL_FROM_ADDRESS: "login@example.com",
    });

    expect(config.mode).toBe("smtp");
    expect(config).toMatchObject({
      smtp: {
        host: "smtp.postmarkapp.com",
        port: 587,
        encryption: "starttls",
        fromAddress: "login@example.com",
        fromName: "My Agent Loop",
      },
    });
  });

  // Half a credential cannot authenticate. Treating it as "no credentials" keeps
  // unauthenticated relays (a local Mailpit) working instead of sending `undefined`
  // as a password.
  it("only uses credentials when both username and password are present", () => {
    const config = resolveEmailDeliveryConfig({
      ...baseEnv,
      SMTP_HOST: "localhost",
      EMAIL_FROM_ADDRESS: "login@example.com",
      SMTP_USERNAME: "user-with-no-password",
    });

    expect(config).toMatchObject({ smtp: { credentials: undefined } });
  });
});
