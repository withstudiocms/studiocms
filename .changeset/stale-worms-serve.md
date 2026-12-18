---
"effectify": minor
---

Refactor and migrate to Effect v4. This version also merges most of the `@withstudiocms/effect` package into this package for simplified management.

The following Modules have been relocated:
- `effectify/httpApi` -> `effectify/web/http-api`
- `effectify/scalar` -> `effectify/web/scalar`
- `effectify/webHandler` -> `effectify/web/handlers`

New Modules:
- `effectify/web/*`: Contains Effectify HttpRouter helpers
- `effectify/cache`: Custom Effect based Cache service
- `effectify/i18n`: Custom i18n Effect Atom helpers (replaces `@nanostores/i18n`)
- `effectify/merge`: Effect based object/array merging utilities
- `effectify/nodeCheck`: Simple node version checking for CLI's and other Effect based programs
- `effectify/smtp`: Effect wrapped nodemailer utilities
- `effectify/stores`: Effect Atom persistent helpers (replaces `@nanostores/persistent`)

Removed Modules:
- `effectify/static`