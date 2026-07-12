import { describe, expect, it } from "vitest";
import { decideMagicLinkDelivery, signupPolicyFrom } from "./magic-link-policy";

describe("signupPolicyFrom", () => {
  it("treats ALLOW_OPEN_SIGNUP=true as open sign-up", () => {
    expect(signupPolicyFrom(true)).toBe("open-signup");
  });

  it("treats ALLOW_OPEN_SIGNUP=false as existing users only", () => {
    expect(signupPolicyFrom(false)).toBe("existing-users-only");
  });
});

describe("decideMagicLinkDelivery", () => {
  // The whole reason this module exists: Better Auth only enforces disableSignUp when
  // the link is verified, so without this check a closed instance would email a
  // working-looking link to any address anyone types into the sign-in form.
  it("does not email an address with no account when sign-up is closed", () => {
    expect(decideMagicLinkDelivery("existing-users-only", "no-account")).toBe(
      "suppress-unknown-recipient",
    );
  });

  it("emails an existing user when sign-up is closed", () => {
    expect(
      decideMagicLinkDelivery("existing-users-only", "account-exists"),
    ).toBe("send-magic-link");
  });

  // On an open instance the account does not exist yet — it is created when the link
  // is verified — so suppressing unknown addresses here would break sign-up entirely.
  it("emails an address with no account when sign-up is open", () => {
    expect(decideMagicLinkDelivery("open-signup", "no-account")).toBe(
      "send-magic-link",
    );
  });

  it("emails an existing user when sign-up is open", () => {
    expect(decideMagicLinkDelivery("open-signup", "account-exists")).toBe(
      "send-magic-link",
    );
  });
});
