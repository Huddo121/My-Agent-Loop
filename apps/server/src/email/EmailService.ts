import type { Result } from "../utils/Result";
import type { EmailAddress } from "./EmailAddress";

/** The content of an email, independent of how it is delivered. */
export type EmailMessage = {
  to: EmailAddress;
  subject: string;
  textBody: string;
  htmlBody: string;
};

export type SentEmail = {
  /** The provider's identifier for the accepted message, for correlating with their activity log. */
  messageId: string;
};

/**
 * The transport rejected or could not deliver the message. This is a business
 * outcome the caller must handle, not a programmer error.
 */
export type EmailDeliveryFailed = {
  kind: "email-delivery-failed";
  reason: string;
};

export type SendEmailError = EmailDeliveryFailed;

export interface EmailService {
  sendEmail(message: EmailMessage): Promise<Result<SentEmail, SendEmailError>>;
}
