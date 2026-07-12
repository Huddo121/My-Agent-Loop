import nodemailer from "nodemailer";
import { match } from "ts-pattern";
import type { SmtpConfig } from "./EmailDeliveryConfig";

export type OutgoingMail = {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
};

/**
 * The slice of nodemailer's `Transporter` we actually depend on. Depending on the
 * narrow port rather than the library lets `SmtpEmailService` be tested with a plain
 * in-memory transport, and keeps nodemailer at a single, replaceable seam.
 */
export interface MailTransport {
  sendMail(mail: OutgoingMail): Promise<{ messageId: string }>;
}

export const createNodemailerTransport = (config: SmtpConfig): MailTransport =>
  nodemailer.createTransport({
    host: config.host,
    port: config.port,
    ...match(config.encryption)
      .with("implicit-tls", () => ({ secure: true }))
      // `secure: false` starts the connection in plaintext; `requireTLS` makes the
      // STARTTLS upgrade mandatory, so a server that fails to offer it errors out
      // instead of quietly sending the credentials and the email in the clear.
      .with("starttls", () => ({ secure: false, requireTLS: true }))
      .with("none", () => ({ secure: false, ignoreTLS: true }))
      .exhaustive(),
    auth:
      config.credentials === undefined
        ? undefined
        : {
            user: config.credentials.username,
            pass: config.credentials.password.getSecretValue(),
          },
  });
