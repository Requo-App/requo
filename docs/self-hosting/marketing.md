# Marketing surface

Cloud marketing pages are gated by `REQUO_MARKETING_ENABLED`.

| Route | Cloud | Self-hosted default |
| --- | --- | --- |
| `/` | Full marketing homepage | Minimal product landing with Sign in / Create account |
| `/features/*`, `/solutions/*`, `/compare/*`, `/guides/*`, `/about` | Rendered | 404 |
| `/pricing`, `/pricing.md` | Rendered | 404 when billing is disabled |
| `/terms`, `/privacy`, `/refund-policy`, `/security`, `/legal/dpa`, `/subprocessors` | Requo legal pages | Controlled by `REQUO_LEGAL_MODE` |
| `/login`, `/signup`, `/onboarding` | Rendered | Rendered |

To enable the full marketing site on a self-hosted install, set
`REQUO_MARKETING_ENABLED=true`. Note that this also enables Requo Cloud copy;
the marketing content itself is product content, not deployment configuration,
and is not genericized by this surface. Most operators should leave it off.

`sitemap.xml`, `robots.txt`, and `llms.txt` omit gated routes and use the
configured product name. The footer and navigation only render enabled links.
