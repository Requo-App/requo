# Legal pages

Self-hosted installs must not present Requo's legal claims as their own. Set
`REQUO_LEGAL_MODE`:

| Mode | Behavior |
| --- | --- |
| `requo` | Requo Cloud legal pages (Cloud default) |
| `generic` | Built-in structure with your configured identity; operator must review |
| `external` | External documents, or a clear "not configured" page (self-hosted default) |

In `external` mode, set the URLs for the documents you provide:

```env
REQUO_LEGAL_MODE=external
REQUO_TERMS_URL=https://example.com/terms
REQUO_PRIVACY_URL=https://example.com/privacy
REQUO_DPA_URL=https://example.com/dpa
REQUO_SECURITY_URL=https://example.com/security
```

A missing URL renders a "not configured" page with the configured support
email instead of fabricated legal text. `generic` mode inserts an
"operator must review" notice; it is not legal advice.

Legal page bodies, generic error states, and the admin forbidden page resolve
identity and legal values from `lib/config` at runtime, so both environment
variables and mounted config-file overrides reach them. Changing them requires
a process restart, not a rebuild. `REQUO_HOSTING_PROVIDER`,
`REQUO_STORAGE_PROVIDER`, and `REQUO_PAYMENT_PROVIDER` override the provider
labels shown on the legal and security pages. Server metadata, email, and
`security.txt` use the same resolved config identity.

## Subprocessors

The built-in subprocessor list describes Requo Cloud vendors. In `external`
mode it is hidden unless `REQUO_SECURITY_URL` is provided. Provide your own
list with `REQUO_SUBPROCESSORS`:

```bash
REQUO_SUBPROCESSORS='[{"name":"Example Hosting","purpose":"Hosting","url":"https://example.com","location":"EU"}]'
```

`security.txt` uses `REQUO_SECURITY_EMAIL` and, when set, `REQUO_SECURITY_URL`.
