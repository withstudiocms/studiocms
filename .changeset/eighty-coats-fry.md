---
"@withstudiocms/kysely": minor
---

Upgrades to Effect v4

- Relocated `DBCallbackFailure` from `@withstudiocms/kysely/core/client` to `@withstudiocms/kysely/core/errors`.
  - Primary `@withstudiocms/kysely` and `@withstudiocms/kysely/client` export is unaffected
- Updates all Effect schemas and schema types, to reflect new `Schema.Codec<T, R>` and `Schema.Constraint` types from Effect v4.
- Plugins:
  - The previous `SDKLogger` for the Kysely plugin helpers has been replaced by the new `SimpleLogger` and `Logger` from `@withstudiocms/kysely/logger`