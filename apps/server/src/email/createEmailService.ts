import type { Logger } from "../logger/Logger";
import type { EmailDeliveryConfig } from "./EmailDeliveryConfig";
import type { EmailService } from "./EmailService";
import { LoggingEmailService } from "./LoggingEmailService";
import { createNodemailerTransport } from "./MailTransport";
import { SmtpEmailService } from "./SmtpEmailService";

export const createEmailService = (
  config: EmailDeliveryConfig,
  logger: Logger,
): EmailService => {
  if (config.mode === "log-only") {
    logger.warn(
      "SMTP is not configured, sign-in emails will be written to the log instead of sent",
      { hint: "Set SMTP_HOST and EMAIL_FROM_ADDRESS to deliver email" },
    );

    return new LoggingEmailService(logger);
  }

  logger.info("Configured SMTP email delivery", {
    smtpHost: config.smtp.host,
    smtpPort: config.smtp.port,
    encryption: config.smtp.encryption,
    fromAddress: config.smtp.fromAddress,
    authenticated: config.smtp.credentials !== undefined,
  });

  return new SmtpEmailService(
    createNodemailerTransport(config.smtp),
    config.smtp,
    logger,
  );
};
