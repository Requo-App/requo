# Branding and identity

Set identity through `REQUO_*` environment variables or a mounted config file.
Self-hosted defaults are deliberately neutral, not Requo-branded. At minimum
set `REQUO_PRODUCT_NAME` and `REQUO_SUPPORT_EMAIL`.

The product name appears in:

- the app shell and auth pages (via a server-to-client brand provider);
- page metadata, `sitemap.xml`, `robots.txt`, and `llms.txt`;
- transactional email senders and email templates;
- `security.txt` (contact and policy URL).

## Logo and glyph

`REQUO_LOGO_URL` switches the brand mark to an image (`logoMode: image`).
`REQUO_LOGO_MODE=none` hides the mark entirely; `glyph` uses the built-in mark.
The built-in Requo glyph is a Cloud default. Self-hosted installs default to
`none` and should supply their own logo.

## Fonts

`REQUO_BRAND_FONT=apfel|none|custom` selects the brand font.
`REQUO_BRAND_FONT_URL` points to a licensed font for `custom`. When no brand
font is configured, the fallback stack is Geist, Inter, then system UI.

The ApfelGrotezk files under `public/fonts/` are a Requo brand asset. Confirm
their license before shipping them in a self-hosted distribution; do not imply
trademark permission. Font selection is a build-time decision because Next.js
`localFont()` loads files at build time.

## Build-time versus runtime

| Class | Examples | Change requires |
| --- | --- | --- |
| Build-time branding | `NEXT_PUBLIC_REQUO_PRODUCT_NAME`, static metadata, OG images, sitemap, fonts | Rebuild |
| Runtime identity | support email, legal page contents, email sender, `security.txt` | Restart |

`npm run config:check` reports the public brand fingerprint. Compare it across
build and runtime to detect drift.

## Email sender

`EMAIL_FROM_DEFAULT` wins; otherwise the sender is
`<Product> Notifications <notifications@EMAIL_DOMAIN>`, where `<Product>` is
`REQUO_PRODUCT_NAME`. Per-type overrides (`EMAIL_FROM_QUOTES`, etc.) still
apply. `EMAIL_DOMAIN` has no production default for self-hosted installs — set
it (or `EMAIL_FROM_DEFAULT`) when email is enabled.
