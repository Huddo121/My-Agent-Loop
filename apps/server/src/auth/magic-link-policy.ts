import { match } from "ts-pattern";

/** Whether a magic-link request from an address with no account creates one. */
export type SignupPolicy = "open-signup" | "existing-users-only";

export type RecipientAccount = "account-exists" | "no-account";

export type MagicLinkDelivery =
  | "send-magic-link"
  | "suppress-unknown-recipient";

export const signupPolicyFrom = (allowOpenSignup: boolean): SignupPolicy =>
  allowOpenSignup ? "open-signup" : "existing-users-only";

/**
 * Decides whether a requested magic link is actually emailed.
 *
 * Better Auth enforces `disableSignUp` when the link is *verified*, not when it is
 * *sent* — so on a closed instance an unknown address would still be emailed a link
 * that fails on click. That makes the sign-in form an open relay for mail to arbitrary
 * addresses, against our own sending reputation. Suppressing the send here closes that,
 * and because the sign-in endpoint's response is identical either way, it stays
 * resistant to probing for which addresses have accounts.
 */
export const decideMagicLinkDelivery = (
  policy: SignupPolicy,
  account: RecipientAccount,
): MagicLinkDelivery =>
  match<[SignupPolicy, RecipientAccount], MagicLinkDelivery>([policy, account])
    .with(
      ["existing-users-only", "no-account"],
      () => "suppress-unknown-recipient",
    )
    .with(["existing-users-only", "account-exists"], () => "send-magic-link")
    // On an open instance an unknown address is a sign-up, and Better Auth creates the
    // account when the link is verified — so the link still has to be sent.
    .with(["open-signup", "no-account"], () => "send-magic-link")
    .with(["open-signup", "account-exists"], () => "send-magic-link")
    .exhaustive();
