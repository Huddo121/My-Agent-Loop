import type { ProtectedString } from "../utils/ProtectedString";
import type { EmailAddress } from "./EmailAddress";

/**
 * How the SMTP connection is secured. Named rather than a `secure: boolean` because
 * the boolean nodemailer exposes means "implicit TLS", and reads as "is this encrypted
 * at all?" — a misreading that silently downgrades STARTTLS connections to plaintext.
 */
export type SmtpEncryption =
  | "starttls" // Plain connect on 587, then a mandatory upgrade. What Postmark wants.
  | "implicit-tls" // TLS from the first byte, conventionally on 465.
  | "none"; // No encryption. Only for a local capture server such as Mailpit.

export type SmtpCredentials = {
  username: string;
  password: ProtectedString;
};

export type SmtpConfig = {
  host: string;
  port: number;
  encryption: SmtpEncryption;
  /** Undefined for unauthenticated relays (a local capture server, or a host-local MTA). */
  credentials: SmtpCredentials | undefined;
  fromAddress: EmailAddress;
  fromName: string;
};

/**
 * Either we can send mail, or we can't — and if we can't we log the link instead of
 * pretending. Making this a union rather than an `SmtpConfig | undefined` forces every
 * consumer to acknowledge the log-only case rather than defaulting into it.
 */
export type EmailDeliveryConfig =
  | { mode: "smtp"; smtp: SmtpConfig }
  | { mode: "log-only" };
