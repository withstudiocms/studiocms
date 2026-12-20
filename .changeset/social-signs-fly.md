---
"@withstudiocms/auth-kit": minor
---

Refactors Auth-kit utilities for Effect v4

Breaking Changes:
- `EncryptionModule.encryptToString` renamed to `EncryptionModule.encryptString`
- Replaced `makeScript` helper, Now provide options directly to the `AuthKit.Make(...)` Service Builder
- `AuthKit` creation is now much simpler and only requires calling `AuthKit.Make()` with the `RawAuthKitConfig`

Building an AuthKit Test Effect instance:

```ts
import { Effect } from 'effect';
import { AuthKit } from '@withstudiocms/auth-kit';
import type { RawAuthKitConfig } from '@withstudiocms/auth-kit/config';

const config: RawAuthKitConfig = {
	CMS_ENCRYPTION_KEY,
	session: {
		expTime: 60 * 60 * 1000,
		cookieName: 'auth_session',
		sessionTools: {
			createSession: async (session) => session,
			sessionAndUserData: async () => undefined,
			deleteSession: async () => {},
			updateSession: async (_sessionId, session) => session,
		},
	},
	userTools: {
		idGenerator: () => 'test-user-id',
		createLocalUser: async (data) => ({
			...data,
			createdAt: new Date(data.createdAt ?? data.updatedAt),
			updatedAt: new Date(data.updatedAt),
		}),
		createOAuthUser: async ({ userId, provider, providerUserId }) => ({
			userId,
			provider,
			providerUserId,
		}),
		updateLocalUser: async (_userId, data) => ({
			...data,
			createdAt: new Date(),
			updatedAt: new Date(data.updatedAt),
		}),
		getUserById: async () => undefined,
		getUserByEmail: async () => undefined,
		getCurrentPermissions: async () => null,
	},
};

const authKit = await Effect.runPromise(AuthKit.pipe(Effect.provide(AuthKit.Make(config))));
```