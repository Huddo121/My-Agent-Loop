import { describe, expect, it } from "vitest";
import { buildMagicLinkEmail } from "./magic-link-email";

const MAGIC_LINK_URL =
  "https://loop.example.com/api/auth/magic-link/verify?token=abc123&callbackURL=%2Fprojects";

describe("buildMagicLinkEmail", () => {
  it("includes the link verbatim in the text body so it can be copied out", () => {
    const content = buildMagicLinkEmail(MAGIC_LINK_URL, 15);

    expect(content.textBody).toContain(MAGIC_LINK_URL);
  });

  // The magic link always carries query parameters, so its `&` separators must be
  // entity-escaped. An unescaped `&callbackURL=` can be parsed as an entity and
  // corrupt the href, producing a link that 404s or drops the redirect target.
  it("escapes ampersands in the link so the href survives HTML parsing", () => {
    const content = buildMagicLinkEmail(MAGIC_LINK_URL, 15);

    expect(content.htmlBody).toContain(
      "token=abc123&amp;callbackURL=%2Fprojects",
    );
    expect(content.htmlBody).not.toContain("token=abc123&callbackURL");
  });

  it("tells the reader how long the link lasts", () => {
    const content = buildMagicLinkEmail(MAGIC_LINK_URL, 15);

    expect(content.textBody).toContain("expires in 15 minutes");
    expect(content.htmlBody).toContain("expires in 15 minutes");
  });

  it("has a subject", () => {
    expect(buildMagicLinkEmail(MAGIC_LINK_URL, 15).subject).toBe(
      "Your My Agent Loop sign-in link",
    );
  });
});
