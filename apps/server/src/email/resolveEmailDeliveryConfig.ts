import type { Env } from "../env";
import type { EmailAddress } from "./EmailAddress";
import type { EmailDeliveryConfig } from "./EmailDeliveryConfig";

/**
 * Collapses the flat SMTP_* env vars into the delivery config. `SMTP_HOST` is the
 * switch: with it set, `env.ts` has already guaranteed a from-address, so the SMTP
 * branch is fully determined. Without it we log links instead of sending them.
 */
export const resolveEmailDeliveryConfig = (
  env: Pick<
    Env,
    | "SMTP_HOST"
    | "SMTP_PORT"
    | "SMTP_ENCRYPTION"
    | "SMTP_USERNAME"
    | "SMTP_PASSWORD"
    | "EMAIL_FROM_ADDRESS"
    | "EMAIL_FROM_NAME"
  >,
): EmailDeliveryConfig => {
  if (env.SMTP_HOST === undefined || env.EMAIL_FROM_ADDRESS === undefined) {
    return { mode: "log-only" };
  }

  return {
    mode: "smtp",
    smtp: {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      encryption: env.SMTP_ENCRYPTION,
      // A username with no password (or vice versa) cannot authenticate, so treat
      // only the complete pair as credentials and otherwise connect anonymously.
      credentials:
        env.SMTP_USERNAME !== undefined && env.SMTP_PASSWORD !== undefined
          ? { username: env.SMTP_USERNAME, password: env.SMTP_PASSWORD }
          : undefined,
      fromAddress: env.EMAIL_FROM_ADDRESS as EmailAddress,
      fromName: env.EMAIL_FROM_NAME,
    },
  };
};
