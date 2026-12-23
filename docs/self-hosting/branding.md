# Branding and identity

Set identity through `REQUO_*` environment variables or a mounted config file.
Self-hosted defaults are deliberately neutral, not Requo-branded. At minimum
set `REQUO_PRODUCT_NAME` and `REQUO_SUPPORT_EMAIL`. Runtime branding needs a
process restart after a change, not a rebuild.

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

## Runtime versus build-time

| Class | Examples | Change requires |
| --- | --- | --- |
| Runtime identity | product/company name, legal pages, metadata, `robots.txt`, `sitemap.xml`, `llms.txt`, browser public settings (`NEXT_PUBLIC_*`), email sender, `security.txt` | Restart |
| Build-time assets | brand-font files, bundled logo/icon/OG fallbacks, `/pricing` `Vary` geo header | Rebuild |

The root layout passes resolved identity and public settings to the browser at
runtime. Legal pages, error states, and the admin forbidden page use the same
resolved config identity, including mounted config-file overrides. See
[legal](./legal.md).

`npm run config:check` reports the public brand fingerprint. Compare it across
deployments to detect configuration drift.

## Email sender

`EMAIL_FROM_DEFAULT` wins; otherwise the sender is
`<Product> Notifications <notifications@EMAIL_DOMAIN>`, where `<Product>` is
`REQUO_PRODUCT_NAME`. Per-type overrides (`EMAIL_FROM_QUOTES`, etc.) still
apply. `EMAIL_DOMAIN` has no production default for self-hosted installs — set
it (or `EMAIL_FROM_DEFAULT`) when email is enabled.
