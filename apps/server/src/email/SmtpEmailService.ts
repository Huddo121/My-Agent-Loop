import type { Logger } from "../logger/Logger";
import type { Result } from "../utils/Result";
import type { SmtpConfig } from "./EmailDeliveryConfig";
import type {
  EmailMessage,
  EmailService,
  SendEmailError,
  SentEmail,
} from "./EmailService";
import type { MailTransport } from "./MailTransport";

/** RFC 5322 display-name form, e.g. `My Agent Loop <login@example.com>`. */
const formatFromHeader = (config: SmtpConfig): string =>
  `${JSON.stringify(config.fromName)} <${config.fromAddress}>`;

export class SmtpEmailService implements EmailService {
  constructor(
    private readonly transport: MailTransport,
    private readonly config: SmtpConfig,
    private readonly logger: Logger,
  ) {}

  async sendEmail(
    message: EmailMessage,
  ): Promise<Result<SentEmail, SendEmailError>> {
    try {
      const accepted = await this.transport.sendMail({
        from: formatFromHeader(this.config),
        to: message.to,
        subject: message.subject,
        text: message.textBody,
        html: message.htmlBody,
      });

      this.logger.info("Sent email over SMTP", {
        recipient: message.to,
        subject: message.subject,
        messageId: accepted.messageId,
        smtpHost: this.config.host,
      });

      return { success: true, value: { messageId: accepted.messageId } };
    } catch (cause) {
      // A refused connection, a bad credential, or a rejected recipient are all
      // expected operational outcomes for a network call, so they become a failed
      // Result rather than an exception that unwinds the auth handler.
      const reason = cause instanceof Error ? cause.message : String(cause);

      this.logger.error("Failed to send email over SMTP", {
        recipient: message.to,
        subject: message.subject,
        smtpHost: this.config.host,
        reason,
      });

      return {
        success: false,
        error: { kind: "email-delivery-failed", reason },
      };
    }
  }
}
