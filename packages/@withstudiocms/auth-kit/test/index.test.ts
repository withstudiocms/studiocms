import * as allure from 'allure-js-commons';
import { Effect } from 'effect';
import { describe, expect, test } from 'vitest';
import type { RawAuthKitConfig } from '../src/config.js';
import { AuthKit } from '../src/index.js';
import { parentSuiteName, sharedTags } from './test-utils.js';

const localSuiteName = 'AuthKit Service Tests';

// Generate a 16-byte base64 key for AES-128-GCM
const keyBytes = new Uint8Array(16);
for (let i = 0; i < 16; i++) keyBytes[i] = i + 1;
const CMS_ENCRYPTION_KEY = Buffer.from(keyBytes).toString('base64');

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

describe(parentSuiteName, () => {
	test('AuthKit - exposes all four services', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('Service Composition Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should provide Encryption, Password, Session, and User', async () => {
			expect(Object.keys(authKit).sort()).toEqual(['Encryption', 'Password', 'Session', 'User']);
		});
	});

	test('AuthKit - encrypts and decrypts strings', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('Encryption Integration Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should round-trip a string through encryption', async () => {
			const encrypted = await Effect.runPromise(authKit.Encryption.encryptString('auth-kit test'));
			const decrypted = await Effect.runPromise(authKit.Encryption.decryptToString(encrypted));

			expect(decrypted).toBe('auth-kit test');
		});
	});

	test('AuthKit - hashes and verifies passwords', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('Password Integration Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should verify the password used to create the hash', async () => {
			const hash = await Effect.runPromise(authKit.Password.hashPassword('test-password-123'));
			const verified = await Effect.runPromise(
				authKit.Password.verifyPasswordHash(hash, 'test-password-123')
			);

			expect(verified).toBe(true);
		});
	});

	test('AuthKit - generates session tokens', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('Session Integration Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should generate a base32 session token', async () => {
			const token = await Effect.runPromise(authKit.Session.generateSessionToken());

			expect(token).toMatch(/^[a-z2-7]+$/);
			expect(token).toHaveLength(32);
		});
	});

	test('AuthKit - applies user permission levels', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('User Integration Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should allow an admin to satisfy editor permissions', async () => {
			const isAllowed = await Effect.runPromise(
				authKit.User.isUserAllowed(
					{ isLoggedIn: true, user: null, permissionLevel: 'admin' },
					'editor'
				)
			);

			expect(isAllowed).toBe(true);
		});
	});
});
