import { env } from "../env";
import { ConsoleLogger } from "../logger/Logger";
import { createEmailService } from "./createEmailService";
import { resolveEmailDeliveryConfig } from "./resolveEmailDeliveryConfig";

export type {
  EmailAddress,
  InvalidEmailAddress,
} from "./EmailAddress";
export { parseEmailAddress } from "./EmailAddress";
export type {
  EmailDeliveryConfig,
  SmtpConfig,
  SmtpCredentials,
  SmtpEncryption,
} from "./EmailDeliveryConfig";
export type {
  EmailDeliveryFailed,
  EmailMessage,
  EmailService,
  SendEmailError,
  SentEmail,
} from "./EmailService";
export type { MagicLinkEmailContent } from "./magic-link-email";
export { buildMagicLinkEmail } from "./magic-link-email";

/**
 * Built here rather than in `services.ts` because `auth/auth.ts` needs it at module
 * scope, and it already reaches for `db` and `env` the same way. Importing the full
 * service graph into the auth module would drag Docker and BullMQ in behind it.
 */
export const emailService = createEmailService(
  resolveEmailDeliveryConfig(env),
  ConsoleLogger,
);
