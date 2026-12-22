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
`none` and should supply their own logo. Bundled Requo artwork remains in
`public/logo.svg`, `app/icon.svg`, the generated social-preview image, and push
notification fallback icons; supply `REQUO_LOGO_URL` / `REQUO_ICON_URL` /
`REQUO_OG_IMAGE_URL` or replace those assets in source for a different brand.

## Fonts

`REQUO_BRAND_FONT=apfel|none|custom` and `REQUO_BRAND_FONT_URL` are part of the
configuration schema, but the current root layout hardcodes the bundled
ApfelGrotezk `localFont()` files under `public/fonts/` and does not consume
these settings yet. Changing the brand font requires a code change and rebuild;
setting these variables alone has no effect. The fallback stack is Geist, Inter,
then system UI.

The ApfelGrotezk files under `public/fonts/` are a Requo brand asset. Confirm
their license before shipping them in a self-hosted distribution; do not imply
trademark permission. Font selection is a build-time decision because Next.js
`localFont()` loads files at build time.

## Build-time versus runtime

| Class | Examples | Change requires |
| --- | --- | --- |
| Build-time branding | `NEXT_PUBLIC_REQUO_PRODUCT_NAME`, static metadata, OG images, sitemap | Rebuild |
| Runtime identity | support email, legal page contents, email sender, `security.txt` | Restart |

Mounted config-file identity overrides do not reach legal page bodies or
client/edge surfaces that read `legalConfig` from environment variables directly
(generic error states and the admin forbidden page); mirror those values in
env. Server metadata, email, and `security.txt` use the resolved config identity.
See [legal](./legal.md).

`npm run config:check` reports the public brand fingerprint. Compare it across
build and runtime to detect drift.

## Email sender

`EMAIL_FROM_DEFAULT` wins; otherwise the sender is
`<Product> Notifications <notifications@EMAIL_DOMAIN>`, where `<Product>` is
`REQUO_PRODUCT_NAME`. Per-type overrides (`EMAIL_FROM_QUOTES`, etc.) still
apply. `EMAIL_DOMAIN` has no production default for self-hosted installs — set
it (or `EMAIL_FROM_DEFAULT`) when email is enabled.
