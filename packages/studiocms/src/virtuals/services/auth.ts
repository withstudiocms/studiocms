import { CMS_ENCRYPTION_KEY } from 'astro:env/server';
import { notifyAdmin } from 'studiocms:auth/lib';
import { runtime } from 'studiocms:runtime';
import { SDKCoreJs as sdk } from 'studiocms:sdk';
import type { RawAuthKitConfig } from '@withstudiocms/auth-kit/config';
import { AuthSessionCookieName } from '../../consts.js';

/**
 * The configuration for the AuthKit service.
 */
export const authKitConfig: RawAuthKitConfig = {
	CMS_ENCRYPTION_KEY,
	session: {
		cookieName: AuthSessionCookieName,
		expTime: 1000 * 60 * 60 * 24 * 14,
		sessionTools: {
			createSession: async ({ expiresAt, ...params }) =>
				sdk.run(sdk.AUTH.session.create({ expiresAt: expiresAt.toISOString(), ...params })),
			deleteSession: async (sessionId) =>
				sdk.run(sdk.AUTH.session.delete(sessionId)).then(() => void 0),
			sessionAndUserData: async (sessionId) => sdk.run(sdk.AUTH.session.sessionWithUser(sessionId)),
			updateSession: async (sessionId, params) =>
				sdk.run(sdk.AUTH.session.update({ id: sessionId, newDate: params.expiresAt })),
		},
	},
	userTools: {
		idGenerator: () => crypto.randomUUID(),
		createLocalUser: async (params) => sdk.run(sdk.AUTH.user.create(params, 'visitor')),
		createOAuthUser: async (params) => sdk.run(sdk.AUTH.oAuth.create(params)),
		getCurrentPermissions: async (userId) => sdk.run(sdk.AUTH.permission.currentStatus(userId)),
		getUserById: async (id) => sdk.run(sdk.GET.users.byId(id)),
		getUserByEmail: async (email) => sdk.run(sdk.GET.users.byEmail(email)),
		updateLocalUser: async (userId, userData) =>
			sdk.run(sdk.AUTH.user.update({ userId, userData })),
		notifier: {
			admin: (type, message) => runtime.runPromise(notifyAdmin(type, message)),
		},
	},
};
