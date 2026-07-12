# Email setup

MAL has no passwords. The only way to sign in is a **magic link**: you type your email
address, the server emails you a single-use link, and opening it signs you in. So the
mail configuration *is* the login configuration — if email does not work, nobody can
get in.

MAL talks plain **SMTP**. It is not tied to any one provider: Postmark, Fastmail, SES,
Mailgun, a corporate relay, or a container on your laptop all work through the same
settings.

## The two modes

The server picks its mode from whether `SMTP_HOST` is set.

| `SMTP_HOST` | Mode | What happens |
|---|---|---|
| unset | **log-only** | The link is written to the server log instead of being emailed. |
| set | **smtp** | The link is emailed. |

**Log-only is the default, and it is why a fresh checkout can sign in with no mail
provider at all** — you run `pnpm dev`, request a link, and copy it out of the server
log. It is a development convenience, not a fallback you want in production: on a
deployed instance it means nobody can sign in without shell access to the host. The
server logs a warning at startup whenever it is in log-only mode.

There is one deliberate exception to "everything is optional": setting `SMTP_HOST`
without `EMAIL_FROM_ADDRESS` **fails at startup**. A host with no from-address would
connect happily and then be rejected on every send, so it is better to refuse to boot
than to look healthy and deliver nothing.

## Settings

| Variable | Required | Default | Notes |
|---|---|---|---|
| `SMTP_HOST` | to send email | — | Unset means log-only mode. |
| `SMTP_PORT` | no | `587` | |
| `SMTP_ENCRYPTION` | no | `starttls` | `starttls`, `implicit-tls`, or `none`. |
| `SMTP_USERNAME` | usually | — | Omit both username and password for an unauthenticated relay. |
| `SMTP_PASSWORD` | usually | — | |
| `EMAIL_FROM_ADDRESS` | with `SMTP_HOST` | — | Must be an address your provider has authorised. |
| `EMAIL_FROM_NAME` | no | `My Agent Loop` | Display name on the From header. |
| `ALLOW_OPEN_SIGNUP` | no | `true` | `false` closes sign-up — see below. |

### Choosing `SMTP_ENCRYPTION`

- **`starttls`** — connect in plaintext on 587, then require an upgrade to TLS. This is
  what almost every provider wants, and it is the default.
- **`implicit-tls`** — TLS from the first byte, conventionally on port 465.
- **`none`** — no encryption. Only for a local capture server. Never point this at a
  real provider; it would send your credentials in the clear.

`starttls` makes the upgrade **mandatory**: if the server does not offer TLS the send
fails rather than silently falling back to plaintext.

## Postmark

Postmark is what this project is deployed with, so it gets a worked example.

1. Create a **Server** in Postmark. Open its **API Tokens** tab and copy the
   **Server API Token**.
2. Authorise a From address — either confirm a single **Sender Signature**, or verify a
   whole **domain** (DKIM/DNS), after which any address on it can send.
3. Set:

```sh
SMTP_HOST=smtp.postmarkapp.com
SMTP_PORT=587
SMTP_ENCRYPTION=starttls
SMTP_USERNAME=<Server API Token>
SMTP_PASSWORD=<Server API Token>   # yes, the same value
EMAIL_FROM_ADDRESS=login@your-domain.com
EMAIL_FROM_NAME=My Agent Loop
```

Three Postmark-specific traps:

- **Username and password are both the Server API Token.** Not your account login.
- **Port 465 is not supported.** Postmark offers 25, 2525, and 587 — all STARTTLS.
  Use 587.
- **An unauthorised From address fails *silently*.** Unlike Postmark's REST API, which
  rejects it immediately, the SMTP endpoint accepts the message and bounces it
  afterwards. Nodemailer reports success and the mail never arrives. If links stop
  being delivered, check the Postmark Activity feed before you suspect MAL.

## Other providers

Anything that speaks SMTP works. Typical shapes:

```sh
# Fastmail / Google Workspace / most hosts
SMTP_HOST=smtp.fastmail.com
SMTP_PORT=587
SMTP_ENCRYPTION=starttls
SMTP_USERNAME=you@your-domain.com
SMTP_PASSWORD=<an app-specific password>

# Amazon SES
SMTP_HOST=email-smtp.eu-west-1.amazonaws.com
SMTP_PORT=587
SMTP_ENCRYPTION=starttls
SMTP_USERNAME=<SES SMTP username>   # NOT your AWS access key id
SMTP_PASSWORD=<SES SMTP password>
```

Providers almost universally require the From address to be one they have verified.

## Testing locally without a provider

Run a mail catcher — it accepts everything and shows you the result in a browser
instead of delivering it:

```sh
docker run -d --name mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit
```

```sh
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_ENCRYPTION=none
EMAIL_FROM_ADDRESS=login@myagentloop.test
# no username or password — Mailpit does not authenticate
```

Request a sign-in link, then read it at <http://localhost:8025>. This exercises the
real SMTP path, which log-only mode does not.

## Sign-up policy

`ALLOW_OPEN_SIGNUP` decides what a magic-link request for an address with **no account**
does.

- **`true` (default)** — an account is created when the link is opened. Anyone who can
  reach your login page can sign themselves up.
- **`false`** — only existing users can sign in. Requests for unknown addresses are
  ignored: no account, and **no email sent**.

Set it to `false` for a personal or invite-only instance. Note the closed instance
suppresses the *send*, not just the account creation — otherwise the login form would
be an open relay, letting anyone make your mail provider send to arbitrary addresses
and burn your sending reputation.

Either way the sign-in form always responds the same, and always says the same thing
("if an account exists, we've sent a link"). That is deliberate: it stops the form
being used to probe which addresses have accounts.

Because sign-up is open by default, **the first person to request a link on a new
instance gets an account** — so on a public deployment, sign in once yourself, then set
`ALLOW_OPEN_SIGNUP=false` and restart.

## Sign-in links

Links are single-use, expire after **15 minutes**, and allow **3 verification attempts**.

The attempt allowance is not slack for the user — it is there because corporate mail
gateways and link scanners (Outlook Safe Links and similar) *follow links in emails*
before the recipient ever clicks. With a single allowed attempt the scanner consumes
the link and the human is met with an error.

## When email does not arrive

1. **Check the startup log.** `SMTP is not configured, sign-in emails will be written
   to the log instead of sent` means `SMTP_HOST` is unset — you are in log-only mode and
   the link is in the log.
2. **Check for a send error.** `Failed to send email over SMTP` carries the reason from
   the provider; a `535` is a bad username or password.
3. **Nothing logged at all?** On a closed instance (`ALLOW_OPEN_SIGNUP=false`) a request
   for an address with no account is suppressed on purpose, and logs `Suppressed magic
   link for address with no account`.
4. **Send succeeded but no email arrived?** This is almost always an unauthorised From
   address. Check the provider's activity/bounce log.
