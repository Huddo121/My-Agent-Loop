import type { Logger } from "../logger/Logger";
import type { Result } from "../utils/Result";
import type {
  EmailMessage,
  EmailService,
  SendEmailError,
  SentEmail,
} from "./EmailService";

/**
 * Writes the email to the log instead of delivering it, so a checkout with no SMTP
 * configured can still complete a magic-link sign-in: the operator copies the link
 * out of the server log. This is the zero-config development path, and the reason
 * the body is logged in full — there is no inbox to read it from.
 */
export class LoggingEmailService implements EmailService {
  constructor(private readonly logger: Logger) {}

  async sendEmail(
    message: EmailMessage,
  ): Promise<Result<SentEmail, SendEmailError>> {
    this.logger.info(
      "Email delivery is not configured, logging email instead",
      {
        recipient: message.to,
        subject: message.subject,
        textBody: message.textBody,
      },
    );

    return { success: true, value: { messageId: "logged-not-delivered" } };
  }
}
