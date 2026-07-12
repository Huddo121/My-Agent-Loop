import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { oauthProvider } from "@better-auth/oauth-provider";
import { betterAuth } from "better-auth";
import { jwt, magicLink } from "better-auth/plugins";
import { db } from "../db";
import {
  accountTable,
  jwksTable,
  oauthAccessTokenTable,
  oauthClientTable,
  oauthConsentTable,
  oauthRefreshTokenTable,
  sessionTable,
  userTable,
  verificationTable,
} from "../db/schema";
import { buildMagicLinkEmail, emailService, parseEmailAddress } from "../email";
import { env } from "../env";
import { ConsoleLogger } from "../logger/Logger";
import { decideMagicLinkDelivery, signupPolicyFrom } from "./magic-link-policy";
import { DatabaseUserAccountRepository } from "./UserAccountRepository";

/** Where Better Auth is mounted (`/oauth2/*`, session, magic link, …). */
const authBaseURL = new URL("/api/auth", env.APP_BASE_URL).toString();

// OAuth/JWT issuer is the public app origin so discovery stays at
// `/.well-known/oauth-authorization-server` and `/.well-known/openid-configuration`.
// Endpoints in AS metadata still use `authBaseURL` (see oauth-provider).
const issuer = new URL(env.APP_BASE_URL).origin;

// The frontend sign-in surface today is the `AuthGate` component rendered at
// the root path when the user has no session, so the OAuth login prompt
// redirects there. A future TODO may introduce a dedicated `/sign-in` route;
// once it does this should be updated to match.
const loginPage = new URL("/", env.APP_BASE_URL).toString();

// Placeholder for the dedicated frontend OAuth consent route. The
// `frontend-oauth-consent-route` TODO will create the actual React Router
// route at this path. Keep these in sync.
const consentPage = new URL("/oauth/consent", env.APP_BASE_URL).toString();

// Long enough to survive greylisting and a slow mail hop, short enough that a link
// sitting in an unattended inbox is not a standing key to the account.
const MAGIC_LINK_EXPIRY_MINUTES = 15;

const signupPolicy = signupPolicyFrom(env.ALLOW_OPEN_SIGNUP);
const userAccountRepository = new DatabaseUserAccountRepository();

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: authBaseURL,
  trustedOrigins: [env.APP_BASE_URL],
  emailAndPassword: {
    enabled: false,
  },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: userTable,
      session: sessionTable,
      account: accountTable,
      verification: verificationTable,
      jwks: jwksTable,
      oauthClient: oauthClientTable,
      oauthRefreshToken: oauthRefreshTokenTable,
      oauthAccessToken: oauthAccessTokenTable,
      oauthConsent: oauthConsentTable,
    },
  }),
  plugins: [
    magicLink({
      // Better Auth defaults to a 5-minute, strictly single-use link. Both were fine
      // when the link went to a console; now that it travels through real mail, a
      // scanner or link-prefetcher (Outlook Safe Links and friends) follows the URL
      // and would burn the only attempt before the human ever clicks it. Allow a few
      // attempts, and give delivery time to happen.
      expiresIn: MAGIC_LINK_EXPIRY_MINUTES * 60,
      allowedAttempts: 3,
      // Store only a hash of the token, so a read of the verification table — a
      // backup, a replica, a leaked dump — cannot be replayed to mint a session.
      // Better Auth hashes on both write and lookup, so the plaintext token exists
      // only in the emailed URL.
      storeToken: "hashed",
      // Closes sign-up at *verification* time. The send-time check in sendMagicLink
      // below is what stops us emailing strangers in the first place; this is the
      // authoritative gate that actually prevents account creation.
      disableSignUp: !env.ALLOW_OPEN_SIGNUP,
      sendMagicLink: async ({ email, url }) => {
        const recipient = parseEmailAddress(email);

        if (!recipient.success) {
          ConsoleLogger.warn("Rejected magic link for unparseable address", {
            reason: recipient.error.kind,
          });
          return;
        }

        const account = await userAccountRepository.lookupAccount(
          recipient.value,
        );
        const delivery = decideMagicLinkDelivery(signupPolicy, account);

        if (delivery === "suppress-unknown-recipient") {
          ConsoleLogger.info(
            "Suppressed magic link for address with no account",
            { recipient: recipient.value, signupPolicy },
          );
          return;
        }

        const content = buildMagicLinkEmail(url, MAGIC_LINK_EXPIRY_MINUTES);
        const sent = await emailService.sendEmail({
          to: recipient.value,
          subject: content.subject,
          textBody: content.textBody,
          htmlBody: content.htmlBody,
        });

        if (!sent.success) {
          // Better Auth has already stored the verification token, so the link itself
          // is valid — we simply could not deliver it. Surface the failure to the
          // caller so the sign-in form can say "try again" rather than claiming success.
          ConsoleLogger.error("Failed to deliver magic link", {
            recipient: recipient.value,
            reason: sent.error.reason,
          });
          throw new Error("Failed to send the sign-in email");
        }

        ConsoleLogger.info("Delivered magic link", {
          recipient: recipient.value,
          messageId: sent.value.messageId,
        });
      },
    }),
    // The jwt plugin must be registered for the oauth-provider plugin so
    // access/id tokens are signed asymmetrically and a JWKS endpoint is
    // exposed. We disable middleware-set JWT headers per the Better Auth
    // docs because session payloads should not be signed when running as an
    // OAuth provider.
    jwt({
      jwt: {
        issuer,
        audience: issuer,
      },
      disableSettingJwtHeader: true,
    }),
    oauthProvider({
      scopes: ["openid", "profile", "email", "offline_access"],
      silenceWarnings: {
        oauthAuthServerConfig: true,
        openidConfig: true,
      },
      // Tokens issued for the `mal-cli` client are audienced at the issuer
      // itself. Additional audiences (e.g. resource servers) can be added
      // here as the surface grows.
      validAudiences: [issuer],
      loginPage,
      consentPage,
    }),
  ],
});
