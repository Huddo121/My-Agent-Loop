import type {
  EmailMessage,
  EmailService,
  SendEmailError,
  SentEmail,
} from "../email";
import type { Result } from "../utils/Result";

/**
 * Records the emails it was asked to send so tests can assert on the outcome
 * (what was sent, to whom) rather than on interactions with a mock.
 */
export class FakeEmailService implements EmailService {
  readonly sent: EmailMessage[] = [];

  /** When set, the next and every subsequent send fails with this reason. */
  private failureReason: string | undefined;

  failSendsWith(reason: string): void {
    this.failureReason = reason;
  }

  async sendEmail(
    message: EmailMessage,
  ): Promise<Result<SentEmail, SendEmailError>> {
    if (this.failureReason !== undefined) {
      return {
        success: false,
        error: { kind: "email-delivery-failed", reason: this.failureReason },
      };
    }

    this.sent.push(message);

    return {
      success: true,
      value: { messageId: `fake-message-${this.sent.length}` },
    };
  }
}
