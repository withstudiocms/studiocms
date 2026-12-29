---
"studiocms": minor
---

Refactor and migrate to Effect v4


Breaking Changes
- CLI
  - Now requires Node.js `v22.20.0` or above
- Removed `studiocms/effect` export
- Config files may no longer use `.cjs` or `.cts` extensions
- Removed legacy `studiocms/runtime` export
- `studiocms:sdk/types` removed, use direct types from `@withstudiocms/sdk`
- `studiocms:client/apiClients` removed, use `studiocms/client/apiClients` instead.
- `studiocms/sdk/*` exports removed. Now utilize the `studiocms:runtime` and `@withstudiocms/sdk` modules instead.
- `studiocms:sdk` now exports a reworked SDK, please use the example below to migrate away from this module to take advantage of the new runtime module.
- `studiocms:auth/lib` simplified, all AuthKit utilities (Session, User, etc) are now available directly as `import { AuthKit } from '@withstudiocms/auth-kit'` and can be ran via the `runtime.runPromise` helper as described below.
- Refactored how SDK calls work:

Previously:
```ts
import { Effect, runEffect } from '@withstudiocms/effect';
import { SDKCore } from 'studiocms:sdk';

const [user, diffs, pages, userTokens] = await runEffect(
	SDKCore.pipe(
		Effect.flatMap((client) =>
			Effect.all([
				client.GET.users.byId(userId),
				client.diffTracking.get.byUserId.latest(userId, 5),
				client.GET.pages(),
				client.REST_API.tokens.get(userId),
			])
		)
	)
);
```

Now:
```ts
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { runtime } from 'studiocms:runtime';
import { Effect } from 'effect';

const [user, diffs, pages, userTokens] = await runtime.runPromise(
	StudioCMSSDK.pipe(
		Effect.flatMap((client) =>
			Effect.all([
				client.GET.users.byId(userId),
				client.diffTracking.get.byUserId.latest(userId, 5),
				client.GET.pages(),
				client.REST_API.tokens.get(userId),
			])
		)
	)
);
```