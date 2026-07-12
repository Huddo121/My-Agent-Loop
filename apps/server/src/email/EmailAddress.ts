import z from "zod";
import type { Branded } from "../utils/Branded";
import type { Result } from "../utils/Result";

export type EmailAddress = Branded<string, "EmailAddress">;

export type InvalidEmailAddress = {
  kind: "invalid-email-address";
  value: string;
};

const emailAddressSchema = z.email();

/**
 * The single place a `string` becomes an `EmailAddress`. Anything downstream that
 * accepts an `EmailAddress` therefore knows the value has been through this parser.
 */
export const parseEmailAddress = (
  value: string,
): Result<EmailAddress, InvalidEmailAddress> => {
  const parsed = emailAddressSchema.safeParse(value);

  if (!parsed.success) {
    return {
      success: false,
      error: { kind: "invalid-email-address", value },
    };
  }

  return { success: true, value: parsed.data as EmailAddress };
};
