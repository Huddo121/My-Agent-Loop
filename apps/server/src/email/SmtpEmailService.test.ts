import { describe, expect, it } from "vitest";
import { CapturingLogger } from "../test-fakes";
import { ProtectedString } from "../utils/ProtectedString";
import type { EmailAddress } from "./EmailAddress";
import type { SmtpConfig } from "./EmailDeliveryConfig";
import type { EmailMessage } from "./EmailService";
import type { MailTransport, OutgoingMail } from "./MailTransport";
import { SmtpEmailService } from "./SmtpEmailService";

class RecordingTransport implements MailTransport {
  readonly sent: OutgoingMail[] = [];

  async sendMail(mail: OutgoingMail): Promise<{ messageId: string }> {
    this.sent.push(mail);
    return { messageId: "message-1" };
  }
}

class RejectingTransport implements MailTransport {
  async sendMail(): Promise<{ messageId: string }> {
    throw new Error("Invalid login: 535 Authentication failed");
  }
}

const smtpConfig: SmtpConfig = {
  host: "smtp.postmarkapp.com",
  port: 587,
  encryption: "starttls",
  credentials: {
    username: "token",
    password: new ProtectedString("token"),
  },
  fromAddress: "login@example.com" as EmailAddress,
  fromName: "My Agent Loop",
};

const message: EmailMessage = {
  to: "user@example.com" as EmailAddress,
  subject: "Your sign-in link",
  textBody: "text body",
  htmlBody: "<p>html body</p>",
};

describe("SmtpEmailService", () => {
  it("sends the message with a display-name From header", async () => {
    const transport = new RecordingTransport();
    const service = new SmtpEmailService(
      transport,
      smtpConfig,
      new CapturingLogger(),
    );

    const result = await service.sendEmail(message);

    expect(result).toEqual({
      success: true,
      value: { messageId: "message-1" },
    });
    expect(transport.sent).toEqual([
      {
        from: '"My Agent Loop" <login@example.com>',
        to: "user@example.com",
        subject: "Your sign-in link",
        text: "text body",
        html: "<p>html body</p>",
      },
    ]);
  });

  // A refused connection or a bad token is an expected operational outcome of a network
  // call, not a programmer error — it must arrive as a failed Result so the caller can
  // react, rather than as an exception unwinding through the auth handler.
  it("returns a failed result when the transport rejects", async () => {
    const service = new SmtpEmailService(
      new RejectingTransport(),
      smtpConfig,
      new CapturingLogger(),
    );

    const result = await service.sendEmail(message);

    expect(result).toEqual({
      success: false,
      error: {
        kind: "email-delivery-failed",
        reason: "Invalid login: 535 Authentication failed",
      },
    });
  });

  it("logs the failure so a misconfigured mailer is diagnosable", async () => {
    const logger = new CapturingLogger();
    const service = new SmtpEmailService(
      new RejectingTransport(),
      smtpConfig,
      logger,
    );

    await service.sendEmail(message);

    expect(logger.errors).toHaveLength(1);
    expect(logger.errors[0]?.[0]).toBe("Failed to send email over SMTP");
  });
});
