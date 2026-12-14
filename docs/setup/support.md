# Support and help center

Requo does not load a third-party chat widget. Support is handled by a first-party
contact form that delivers email to the configured support inbox, plus a public
help page and a separate hosted documentation site.

## Where users get help

| Surface | Route / location | Behavior |
|---|---|---|
| Public quick answers and contact form | `/help` | Static, indexable FAQ plus the support form; works in self-hosted installs. |
| Full help center | Configured `identity.helpCenterUrl` (default `https://docs.requo.app`) | External link from `/help`, the marketing footer, and Settings → Help & Support. Self-hosters can point it at their own docs or set it to `none` to hide it. |
| In-app support | `/{businessSlug}/settings/support` | Business-scoped page with the same contact form and links to the help surfaces. Sign-in context is added by the server. |

The hosted documentation site lives in the separate `requo-help-center` repository
and is published with Mintlify. It is deliberately not bundled into this Next.js
app: Mintlify is a hosted publisher, and copying it into the app would not make
the docs available to self-hosted installs.

## Contact form

`features/support/actions/contact-support.ts` accepts a name, email, topic, and
message. It:

- validates every field with Zod and returns field errors to the form;
- rate-limits submissions with `assertPublicActionRateLimit` (`contact-support`,
  3 per email per 15 minutes, with scope/IP backstops);
- derives sign-in context from the session on the server — it never trusts a
  client-supplied business id or membership claim;
- HTML-escapes all user text before including it in the email body;
- sends through `sendEmailWithFallback` with `emailType: "support"` and a reply-to
  of the submitter, so replies land in the visitor's inbox.

## Configuration

```bash
# Inbox that receives support requests
REQUO_SUPPORT_EMAIL=support@example.com

# Optional: point at your own docs, or `none` to hide all help-center links
REQUO_HELP_CENTER_URL=https://docs.example.com
```

Both values are part of `identity` in the configuration loader and can also be
set through `REQUO_CONFIG_FILE` or a mounted config file. The sender address uses
`EMAIL_FROM_SUPPORT` when set, consistent with the other email types.

## If email delivery is not configured

The form reports a failure instead of silently dropping the request. The support
email address is shown alongside the form as a fallback. Configure a provider
using the `EMAIL_FROM_*` / `REQUO_EMAIL_DRIVER` settings documented in
[self-hosting](../self-hosting.md).
