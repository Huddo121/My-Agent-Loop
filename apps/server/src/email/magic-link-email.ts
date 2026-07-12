const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (character) => HTML_ESCAPES[character] ?? character,
  );

export type MagicLinkEmailContent = {
  subject: string;
  textBody: string;
  htmlBody: string;
};

/**
 * Builds the sign-in email. Pure: URL and expiry in, content out — so the wording and
 * the escaping are testable without a transport.
 *
 * The link is rendered as a bare URL as well as an anchor because some mail clients
 * strip anchors, and a magic link the reader cannot reach is a locked-out user.
 */
export const buildMagicLinkEmail = (
  magicLinkUrl: string,
  expiryMinutes: number,
): MagicLinkEmailContent => {
  const safeUrl = escapeHtml(magicLinkUrl);

  return {
    subject: "Your My Agent Loop sign-in link",
    textBody: [
      "Sign in to My Agent Loop by opening the link below.",
      "",
      magicLinkUrl,
      "",
      `This link expires in ${expiryMinutes} minutes.`,
      "If you did not request it, you can ignore this email.",
    ].join("\n"),
    htmlBody: [
      '<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;line-height:1.5;color:#111">',
      '<h1 style="font-size:20px;margin:0 0 16px">Sign in to My Agent Loop</h1>',
      `<p style="margin:0 0 24px"><a href="${safeUrl}" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Sign in</a></p>`,
      '<p style="margin:0 0 8px;color:#555">Or paste this link into your browser:</p>',
      `<p style="margin:0 0 24px;word-break:break-all"><a href="${safeUrl}">${safeUrl}</a></p>`,
      `<p style="margin:0;color:#777;font-size:13px">This link expires in ${expiryMinutes} minutes. If you did not request it, you can ignore this email.</p>`,
      "</div>",
    ].join("\n"),
  };
};
