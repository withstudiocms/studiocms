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