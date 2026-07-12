# SMTP email delivery

## Context

Magic-link sign-in was built with a stub sender that logged the link to the server
console (see [better-auth-workspace-memberships](./better-auth-workspace-memberships.md),
which deliberately deferred picking a mail provider). That is fine for development and
impossible in production: signing in requires shell access to read the log.

## Decision

Send email over **SMTP**, using **nodemailer**, rather than integrating a provider's
HTTP API.

SMTP is the universal interface. It means MAL is not coupled to Postmark — the instance
this project deploys happens to use Postmark, but any operator can point
`SMTP_HOST`/`SMTP_USERNAME`/`SMTP_PASSWORD` at Fastmail, SES, a corporate relay, or a
local capture server and get the same behaviour with no code change. A provider SDK
would have bought us nothing here (we send one kind of transactional email) at the cost
of locking every deployment to the same vendor.

Nodemailer is the de-facto SMTP client for Node. It has no runtime dependencies. It
ships no types, so `@types/nodemailer` is a dev dependency.

### Shape

`src/email/` owns delivery. `EmailService` is the interface; `SmtpEmailService` sends,
and `LoggingEmailService` writes the email to the log instead. `resolveEmailDeliveryConfig`
collapses the flat `SMTP_*` env vars into an `EmailDeliveryConfig` union — `{mode: "smtp"}`
or `{mode: "log-only"}` — so consumers must acknowledge the log-only case rather than
defaulting into it.

`SmtpEmailService` depends on a narrow `MailTransport` port rather than on nodemailer,
which keeps the library at a single replaceable seam and lets the service be tested with
an in-memory transport instead of a module mock.

Delivery failure is a `Result`, not an exception: a refused connection or a bad
credential is an expected operational outcome of a network call, and callers should have
to handle it.

### Log-only is the default

With no `SMTP_HOST`, the server logs magic links instead of sending them. This preserves
zero-config local development — a fresh checkout can sign in without a mail provider.

We considered making SMTP mandatory in production (failing startup when
`NODE_ENV=production` and SMTP is unset) and chose not to, to keep the deployment story
uniform; the server warns loudly at startup instead. Setting `SMTP_HOST` *without*
`EMAIL_FROM_ADDRESS` does fail at startup, because that combination is never
intentional — it would connect and then be rejected on every send.

## Consequences

### Sign-up must be filtered at send time, not just at verify time

Better Auth's `magicLink` plugin enforces `disableSignUp` when the link is **verified**,
not when it is **sent**: `POST /sign-in/magic-link` never looks the user up. Left alone,
a closed instance would still email a real (if unusable) link to any address typed into
the sign-in form — making the form an open relay for mail to arbitrary addresses,
against our own sending reputation.

So `sendMagicLink` looks the recipient up itself and suppresses the send for unknown
addresses when `ALLOW_OPEN_SIGNUP=false`. `disableSignUp` is still set — it remains the
authoritative gate on account creation — but it is not sufficient on its own. The
decision lives in `auth/magic-link-policy.ts` as a pure function so it is testable and
stated in one place.

The response is identical whether or not the address has an account, so the endpoint
does not become an account-existence oracle. The UI copy is deliberately non-committal
for the same reason.

### Link lifetime was retuned for real mail

Better Auth defaults to a 5-minute link with a single allowed attempt. Both assumed a
link that materialises instantly and that nothing else touches. Real mail is neither:
corporate gateways and link scanners follow URLs in emails before the recipient does,
which would burn the only attempt. Links now last 15 minutes and allow 3 attempts.

### Tokens are stored hashed

Better Auth defaults to `storeToken: "plain"`, which puts a live magic-link token in the
`verification` table in cleartext — so any *read* of the database (a backup, a replica, a
leaked dump) yields tokens that can be replayed to mint a session. We set
`storeToken: "hashed"`.

The plugin hashes symmetrically (SHA-256, base64url) on both write and lookup, so the
plaintext token exists only in the emailed URL. No migration is needed: `identifier` is
already `text`. The only cost is that links already in flight across a deploy of this
change stop verifying, which is bounded by the 15-minute expiry.
