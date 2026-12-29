import type { DBCallbackFailure } from '@withstudiocms/kysely/client';
import type { DatabaseError } from '@withstudiocms/kysely/core/errors';
import type { DeleteResult } from '@withstudiocms/kysely/kysely';
import { Context, Effect, Layer, Schema, Struct } from 'effect';
import type { CacheService } from 'effectify/cache';
import { DBClientLive, SDKDefaults, type StorageManagerResolver } from '../context';
import { StudioCMSSDKError } from '../errors';
import {
	StudioCMSEmailVerificationTokens,
	StudioCMSOAuthAccounts,
	StudioCMSPermissions,
	StudioCMSSessionTable,
	StudioCMSUsersTable,
} from '../tables';
import {
	type AuthDeletionResponse,
	type AuthErrorHandlers,
	type AuthErrorTags,
	AuthErrorTagsEntries,
	type tsEmailVerificationTokensSelect,
	type tsOAuthAccounts,
	type tsOAuthAccountsSelect,
	type tsPermissions,
	type tsPermissionsSelect,
	type tsSessionTable,
	type tsSessionTableSelect,
	type tsUsers,
	type tsUsersSelect,
} from '../types';
import { SDKUtilModule } from './util';

interface VerifyEmailModule {
	/**
	 * Retrieves an email verification token by its ID.
	 *
	 * @param id - The ID of the email verification token to retrieve.
	 * @returns A promise that resolves to the email verification token if found, otherwise undefined.
	 */
	get: (
		input: string
	) => Effect.Effect<tsEmailVerificationTokensSelect | undefined, StudioCMSSDKError, never>;
	/**
	 * Creates a new email verification token in the database.
	 *
	 * @param userId - The ID of the user to create the token for.
	 * @returns A promise that resolves to the created email verification token.
	 */
	create: (
		userId: string
	) => Effect.Effect<tsEmailVerificationTokensSelect, StudioCMSSDKError, never>;
	/**
	 * Deletes an email verification token from the database.
	 *
	 * @param userId - The ID of the user associated with the token.
	 * @returns A promise that resolves to the deletion response.
	 */
	delete: (input: string) => Effect.Effect<DeleteResult, StudioCMSSDKError, never>;
}

interface OAuthModule {
	/**
	 * Creates a new OAuth account in the database.
	 *
	 * @param input - The OAuth account data to create.
	 * @returns A promise that resolves to the created OAuth account.
	 */
	create: (
		input: tsOAuthAccounts['Insert']['Type']
	) => Effect.Effect<tsOAuthAccountsSelect, StudioCMSSDKError, never>;
	/**
	 * Deletes an OAuth user account from the database.
	 *
	 * @param input - An object containing the userId and provider of the OAuth account to delete.
	 * @returns A promise that resolves to a status and message indicating the result of the deletion.
	 */
	delete: (input: { readonly userId: string; readonly provider: string }) => AuthDeletionResponse;
	/**
	 * Searches for an OAuth account by provider user ID and user ID.
	 *
	 * @param input - An object containing the providerUserId and userId to search for.
	 * @returns A promise that resolves to the found OAuth account if it exists, otherwise undefined.
	 */
	searchByProviderId: (input: {
		readonly providerUserId: string;
		readonly userId: string;
	}) => Effect.Effect<tsOAuthAccountsSelect | undefined, StudioCMSSDKError, never>;
	/**
	 * Searches for OAuth providers for a given user ID.
	 *
	 * @param input - An object containing the providerId and userId to search for.
	 * @returns A promise that resolves to the found OAuth account if it exists, otherwise undefined.
	 */
	searchProvidersForId: (input: {
		readonly providerId: string;
		readonly userId: string;
	}) => Effect.Effect<tsOAuthAccountsSelect | undefined, StudioCMSSDKError, never>;
}

interface PermissionModule {
	/**
	 * Retrieves the current permission for a user by their ID.
	 *
	 * @param id - The ID of the user whose permission is to be retrieved.
	 * @returns A promise that resolves to the user's permission if found, otherwise undefined.
	 */
	currentStatus: (
		input: string
	) => Effect.Effect<tsPermissionsSelect | undefined, StudioCMSSDKError, never>;
}

interface SessionModule {
	/**
	 * Creates a new session for a user.
	 *
	 * @param data - The session data to create.
	 * @returns A promise that resolves to the created session.
	 */
	create: (
		input: tsSessionTable['Insert']['Type']
	) => Effect.Effect<tsSessionTableSelect, StudioCMSSDKError, never>;
	/**
	 * Retrieves a user's Session by its ID.
	 *
	 * @param id - The ID of the session to retrieve.
	 * @returns A promise that resolves to the session if found, otherwise undefined.
	 */
	getById: (
		input: string
	) => Effect.Effect<tsSessionTableSelect | undefined, StudioCMSSDKError, never>;
	/**
	 * Retrieves a session along with its associated user by session ID.
	 *
	 * @param sessionId - The ID of the session to retrieve.
	 * @returns A promise that resolves to an object containing the session and user if found, otherwise undefined.
	 */
	sessionWithUser: (sessionId: string) => Effect.Effect<
		| {
				session: tsSessionTableSelect;
				user: tsUsersSelect;
		  }
		| undefined,
		StudioCMSSDKError,
		never
	>;
	/**
	 * Deletes a session by its ID.
	 *
	 * @param input - The ID of the session to delete.
	 * @returns A promise that resolves to a status and message indicating the result of the deletion.
	 */
	delete: (input: string) => AuthDeletionResponse;
	/**
	 * Updates a session's expiration date.
	 *
	 * @param input - An object containing the session ID and the new expiration date.
	 * @returns A promise that resolves to the updated session.
	 */
	update: (input: {
		readonly id: string;
		readonly newDate: Date;
	}) => Effect.Effect<tsSessionTableSelect, StudioCMSSDKError, never>;
}

interface UserModule {
	/**
	 * Creates a new user with the specified permissions.
	 *
	 * @param userData - The data for the new user.
	 * @param rank - The permission rank for the new user.
	 * @returns A promise that resolves to the created user.
	 */
	create: (
		userData: tsUsers['Insert']['Type'],
		rank: tsPermissions['Insert']['Type']['rank']
	) => Effect.Effect<tsUsersSelect, StudioCMSSDKError, never>;
	/**
	 * Updates user data for a specified user.
	 *
	 * @param input - An object containing the userId and the userData to update.
	 * @returns A promise that resolves to the updated user.
	 */
	update: (input: {
		readonly userId: string;
		readonly userData: Omit<tsUsers['Update']['Type'], 'createdAt' | 'updatedAt'>;
	}) => Effect.Effect<tsUsersSelect, StudioCMSSDKError, never>;
	/**
	 * Searches for users by username.
	 *
	 * @param username - The username to search for.
	 * @param email - The email to search for.
	 * @returns A promise that resolves to an array of users matching the username.
	 */
	searchUsersForUsernameOrEmail: (
		username?: string,
		email?: string
	) => Effect.Effect<
		{ usernameSearch: tsUsersSelect[]; emailSearch: tsUsersSelect[] },
		StudioCMSSDKError,
		never
	>;

	/**
	 * Verifies the existence of the ghost user.
	 *
	 * @returns A promise that resolves to true if the ghost user exists, otherwise false.
	 */
	ghost: {
		/**
		 * Verifies the existence of the ghost user.
		 *
		 * @returns A promise that resolves to true if the ghost user exists, otherwise false.
		 */
		verifyExists: () => Effect.Effect<boolean, StudioCMSSDKError, never>;
		/**
		 * Creates the ghost user if it does not already exist.
		 *
		 * @returns A promise that resolves to the ghost user.
		 */
		create: () => Effect.Effect<tsUsersSelect, StudioCMSSDKError, never>;
		/**
		 * Retrieves the ghost user.
		 *
		 * @returns A promise that resolves to the ghost user.
		 */
		get: () => Effect.Effect<tsUsersSelect, StudioCMSSDKError, never>;
	};
}

/**
 * Creates the SDK Auth Module.
 */
export interface AuthModule {
	verifyEmail: VerifyEmailModule;
	oAuth: OAuthModule;
	permission: PermissionModule;
	session: SessionModule;
	user: UserModule;
}

/**
 * Catches common DB errors and maps them to structured status/message responses.
 */
const _CatchErrs = (capt: string) =>
	Effect.catchTags<DBCallbackFailure | DatabaseError, AuthErrorHandlers>(
		AuthErrorTagsEntries.reduce(
			(acc, tag) => {
				acc[tag] = () =>
					Effect.succeed({
						status: 'error',
						message: `An error occurred while processing ${capt}`,
					});
				return acc;
			},
			{} as Record<AuthErrorTags, () => AuthDeletionResponse>
		)
	);

/**
 * Creates the SDK Verify Email Module.
 */
const makeVerifyEmailModule: Effect.Effect<VerifyEmailModule, never, DBClientLive | SDKUtilModule> =
	Effect.gen(function* () {
		const [
			{ withCodec, withEncoder },
			{
				Generators: { generateToken },
			},
		] = yield* Effect.all([DBClientLive, SDKUtilModule]);

		/**
		 * Retrieves an email verification token by its ID.
		 */
		const _getVerificationToken = withCodec({
			encoder: Schema.String,
			decoder: Schema.UndefinedOr(StudioCMSEmailVerificationTokens.Select),
			callbackFn: (db, id) =>
				db((client) =>
					client
						.selectFrom('StudioCMSEmailVerificationTokens')
						.selectAll()
						.where('id', '=', id)
						.executeTakeFirst()
				),
		});

		/**
		 * Deletes an email verification token from the database.
		 */
		const _deleteVerificationToken = withEncoder({
			encoder: Schema.String,
			callbackFn: (db, id) =>
				db((client) =>
					client
						.deleteFrom('StudioCMSEmailVerificationTokens')
						.where('userId', '=', id)
						.executeTakeFirst()
				),
		});

		/**
		 * Inserts a new email verification token into the database.
		 */
		const _insertVerificationToken = withCodec({
			encoder: StudioCMSEmailVerificationTokens.Insert,
			decoder: StudioCMSEmailVerificationTokens.Select,
			callbackFn: (db, data) =>
				db((client) =>
					client.transaction().execute(async (trx) => {
						await trx
							.insertInto('StudioCMSEmailVerificationTokens')
							.values(data)
							.executeTakeFirstOrThrow();

						return await trx
							.selectFrom('StudioCMSEmailVerificationTokens')
							.selectAll()
							.where('id', '=', data.id)
							.executeTakeFirstOrThrow();
					})
				),
		});

		/**
		 * Inserts a new email verification token into the database. (Pipped for Effect chaining)
		 */
		const _pippedInsertToken = (userId: string) =>
			Effect.fn((token: string) =>
				_insertVerificationToken({
					id: crypto.randomUUID(),
					userId,
					token,
					expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
				})
			);

		/**
		 * Creates a new email verification token in the database.
		 */
		const _createVerificationToken = Effect.fn((userId: string) =>
			generateToken(userId).pipe(
				Effect.tap(() => _deleteVerificationToken(userId)),
				Effect.flatMap(_pippedInsertToken(userId))
			)
		);

		/**
		 * Module for handling email verification tokens.
		 */
		return {
			get: (input) =>
				_getVerificationToken(input).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
			create: (input) =>
				_createVerificationToken(input).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
			delete: (input) =>
				_deleteVerificationToken(input).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
		};
	});

/**
 * Creates the SDK OAuth Module.
 */
const makeOAuthModule: Effect.Effect<OAuthModule, never, DBClientLive> = Effect.gen(function* () {
	const { withCodec, withEncoder } = yield* DBClientLive;

	/**
	 * Creates a new OAuth account in the database.
	 */
	const _createNewOAuthAccount = withCodec({
		encoder: StudioCMSOAuthAccounts.Insert,
		decoder: StudioCMSOAuthAccounts.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSOAuthAccounts').values(data).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSOAuthAccounts')
						.selectAll()
						.where((eb) =>
							eb.and([eb('userId', '=', data.userId), eb('provider', '=', data.provider)])
						)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Deletes an OAuth user account from the database.
	 */
	const _deleteOAuthUserAccount = withEncoder({
		encoder: Schema.Struct({
			userId: Schema.String,
			provider: Schema.String,
		}),
		callbackFn: (db, { userId, provider }) =>
			db((client) =>
				client
					.deleteFrom('StudioCMSOAuthAccounts')
					.where((eb) => eb.and([eb('userId', '=', userId), eb('provider', '=', provider)]))
					.executeTakeFirst()
			),
	});

	/**
	 * Searches for an OAuth account by provider user ID and user ID.
	 */
	const _searchOAuthAccountByProviderId = withCodec({
		encoder: Schema.Struct({
			providerUserId: Schema.String,
			userId: Schema.String,
		}),
		decoder: Schema.UndefinedOr(StudioCMSOAuthAccounts.Select),
		callbackFn: (db, { providerUserId, userId }) =>
			db((client) =>
				client
					.selectFrom('StudioCMSOAuthAccounts')
					.selectAll()
					.where((eb) =>
						eb.and([eb('providerUserId', '=', providerUserId), eb('userId', '=', userId)])
					)
					.executeTakeFirst()
			),
	});

	/**
	 * Searches for OAuth providers for a given user ID.
	 */
	const _searchOauthProvidersForId = withCodec({
		encoder: Schema.Struct({
			providerId: Schema.String,
			userId: Schema.String,
		}),
		decoder: Schema.UndefinedOr(StudioCMSOAuthAccounts.Select),
		callbackFn: (db, { providerId, userId }) =>
			db((client) =>
				client
					.selectFrom('StudioCMSOAuthAccounts')
					.selectAll()
					.where((eb) => eb.and([eb('provider', '=', providerId), eb('userId', '=', userId)]))
					.executeTakeFirst()
			),
	});

	/**
	 * Module for handling OAuth accounts.
	 */
	return {
		create: (input) =>
			_createNewOAuthAccount(input).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),
		delete: (input: { readonly userId: string; readonly provider: string }): AuthDeletionResponse =>
			_deleteOAuthUserAccount(input).pipe(
				Effect.map(() => ({
					status: 'success' as const,
					message: 'OAuth account deleted successfully',
				})),
				_CatchErrs('OAuth account')
			),
		searchByProviderId: (input) =>
			_searchOAuthAccountByProviderId(input).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),
		searchProvidersForId: (input) =>
			_searchOauthProvidersForId(input).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
			),
	};
});

/**
 * Creates the SDK Permission Module.
 */
const makePermissionModule: Effect.Effect<PermissionModule, never, DBClientLive> = Effect.gen(
	function* () {
		const { withCodec } = yield* DBClientLive;

		// ==============================================
		// DB Operations
		// ==============================================

		/**
		 * Retrieves the current permission for a user by their ID.
		 */
		const _getCurrentPermission = withCodec({
			encoder: Schema.String,
			decoder: Schema.UndefinedOr(StudioCMSPermissions.Select),
			callbackFn: (db, id) =>
				db((client) =>
					client
						.selectFrom('StudioCMSPermissions')
						.selectAll()
						.where('user', '=', id)
						.executeTakeFirst()
				),
		});

		/**
		 * Module for handling permissions.
		 */
		return {
			currentStatus: (input) =>
				_getCurrentPermission(input).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
		};
	}
);

/**
 * Creates the SDK Permission Module.
 */
const makeSessionModule: Effect.Effect<SessionModule, never, DBClientLive> = Effect.gen(
	function* () {
		const { withCodec, withEncoder } = yield* DBClientLive;

		/**
		 * Retrieves a user by their ID.
		 */
		const _getUserById = withCodec({
			encoder: Schema.String,
			decoder: Schema.UndefinedOr(StudioCMSUsersTable.Select),
			callbackFn: (db, id) =>
				db((client) =>
					client
						.selectFrom('StudioCMSUsersTable')
						.selectAll()
						.where('id', '=', id)
						.executeTakeFirst()
				),
		});

		/**
		 * Creates a new session for a user.
		 */
		const _createNewSession = withCodec({
			encoder: StudioCMSSessionTable.Insert,
			decoder: StudioCMSSessionTable.Select,
			callbackFn: (db, data) =>
				db((client) =>
					client.transaction().execute(async (trx) => {
						await trx.insertInto('StudioCMSSessionTable').values(data).executeTakeFirstOrThrow();

						return await trx
							.selectFrom('StudioCMSSessionTable')
							.selectAll()
							.where('id', '=', data.id)
							.executeTakeFirstOrThrow();
					})
				),
		});

		/**
		 * Retrieves a user's Session by its ID.
		 */
		const _getSessionById = withCodec({
			encoder: Schema.String,
			decoder: Schema.UndefinedOr(StudioCMSSessionTable.Select),
			callbackFn: (db, id) =>
				db((client) =>
					client
						.selectFrom('StudioCMSSessionTable')
						.selectAll()
						.where('id', '=', id)
						.executeTakeFirst()
				),
		});

		/**
		 * Deletes a session by its ID.
		 */
		const _deleteSession = withEncoder({
			encoder: Schema.String,
			callbackFn: (db, id) =>
				db((client) =>
					client.deleteFrom('StudioCMSSessionTable').where('id', '=', id).executeTakeFirst()
				),
		});

		/**
		 * Updates a session by its ID.
		 */
		const _updateSession = withCodec({
			encoder: Schema.Struct({
				id: Schema.String,
				newDate: Schema.DateFromString,
			}),
			decoder: StudioCMSSessionTable.Select,
			callbackFn: (db, { id, newDate }) =>
				db((client) =>
					client.transaction().execute(async (trx) => {
						await trx
							.updateTable('StudioCMSSessionTable')
							.set({ expiresAt: newDate })
							.where('id', '=', id)
							.executeTakeFirstOrThrow();

						return await trx
							.selectFrom('StudioCMSSessionTable')
							.selectAll()
							.where('id', '=', id)
							.executeTakeFirstOrThrow();
					})
				),
		});

		/**
		 * Retrieves a session along with its associated user by session ID.
		 */
		const _getSessionWithUserById = Effect.fn(function* (sessionId: string) {
			const session = yield* _getSessionById(sessionId);
			if (!session) return undefined;

			const user = yield* _getUserById(session.userId);
			if (!user) return undefined;

			return {
				session,
				user,
			};
		});

		/**
		 * Module for handling sessions.
		 */
		return {
			create: (input) =>
				_createNewSession(input).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
			getById: (input) =>
				_getSessionById(input).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
			sessionWithUser: (input) =>
				_getSessionWithUserById(input).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
			delete: (input: string): AuthDeletionResponse =>
				_deleteSession(input).pipe(
					Effect.map(() => ({
						status: 'success' as const,
						message: 'Session deleted successfully',
					})),
					_CatchErrs('Session')
				),
			update: (input) =>
				_updateSession(input).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
		};
	}
);

/**
 * Creates the SDK User Module.
 */
const makeUserModule: Effect.Effect<UserModule, never, DBClientLive | SDKDefaults> = Effect.gen(
	function* () {
		const [{ withCodec }, { GhostUserDefaults }] = yield* Effect.all([DBClientLive, SDKDefaults]);

		// ==============================================
		// DB Operations
		// ==============================================

		/**
		 * Retrieves a user by their ID.
		 */
		const _getUserById = withCodec({
			encoder: Schema.String,
			decoder: Schema.UndefinedOr(StudioCMSUsersTable.Select),
			callbackFn: (db, id) =>
				db((client) =>
					client
						.selectFrom('StudioCMSUsersTable')
						.selectAll()
						.where('id', '=', id)
						.executeTakeFirst()
				),
		});

		/**
		 * Creates a new user in the database.
		 */
		const _createNewUser = withCodec({
			encoder: StudioCMSUsersTable.Insert,
			decoder: StudioCMSUsersTable.Select,
			callbackFn: (db, data) =>
				db((client) =>
					client.transaction().execute(async (trx) => {
						await trx.insertInto('StudioCMSUsersTable').values(data).executeTakeFirstOrThrow();

						return await trx
							.selectFrom('StudioCMSUsersTable')
							.selectAll()
							.where('id', '=', data.id)
							.executeTakeFirstOrThrow();
					})
				),
		});

		/**
		 * Creates a new user permission in the database.
		 */
		const _createUserPermission = withCodec({
			encoder: StudioCMSPermissions.Insert,
			decoder: StudioCMSPermissions.Select,
			callbackFn: (db, data) =>
				db((client) =>
					client.transaction().execute(async (trx) => {
						await trx.insertInto('StudioCMSPermissions').values(data).executeTakeFirstOrThrow();

						return await trx
							.selectFrom('StudioCMSPermissions')
							.selectAll()
							.where('user', '=', data.user)
							.executeTakeFirstOrThrow();
					})
				),
		});

		/**
		 * Updates user data for a specified user.
		 */
		const _updateUserData = withCodec({
			encoder: Schema.Struct({
				userId: Schema.String,
				userData: StudioCMSUsersTable.Update.mapFields(Struct.omit(['createdAt', 'updatedAt'])),
			}),
			decoder: StudioCMSUsersTable.Select,
			callbackFn: (db, { userId, userData }) =>
				db((client) =>
					client.transaction().execute(async (trx) => {
						await trx
							.updateTable('StudioCMSUsersTable')
							.set({
								...userData,
								updatedAt: new Date().toISOString(),
							})
							.where('id', '=', userId)
							.executeTakeFirstOrThrow();

						return await trx
							.selectFrom('StudioCMSUsersTable')
							.selectAll()
							.where('id', '=', userId)
							.executeTakeFirstOrThrow();
					})
				),
		});

		/**
		 * Searches for users by username.
		 */
		const _searchForUsername = withCodec({
			encoder: Schema.String,
			decoder: Schema.Array(StudioCMSUsersTable.Select),
			callbackFn: (db, username) =>
				db((client) =>
					client
						.selectFrom('StudioCMSUsersTable')
						.selectAll()
						.where('username', '=', username)
						.execute()
				),
		});

		/**
		 * Searches for users by email.
		 */
		const _searchForEmail = withCodec({
			encoder: Schema.String,
			decoder: Schema.Array(StudioCMSUsersTable.Select),
			callbackFn: (db, email) =>
				db((client) =>
					client.selectFrom('StudioCMSUsersTable').selectAll().where('email', '=', email).execute()
				),
		});

		// ==============================================
		// Helper Functions
		// ==============================================

		/**
		 * Creates a new user with the specified permissions.
		 */
		const _createNewUserWithPermission = Effect.fn(
			(userData: tsUsers['Insert']['Type'], rank: tsPermissions['Insert']['Type']['rank']) =>
				_createNewUser(userData).pipe(
					Effect.tap(({ id: user }) =>
						_createUserPermission({
							user,
							rank,
						})
					)
				)
		);

		/**
		 * Searches for users by username and/or email.
		 */
		const _searchForUsernameOrEmail = Effect.fn(function* (username?: string, email?: string) {
			const usernameSearch: tsUsersSelect[] = [];
			const emailSearch: tsUsersSelect[] = [];

			// Search by username if provided
			if (username) {
				const results = yield* _searchForUsername(username);
				usernameSearch.push(...results);
			}

			// Search by email if provided
			if (email) {
				const results = yield* _searchForEmail(email);
				emailSearch.push(...results);
			}

			return { usernameSearch, emailSearch };
		});

		/**
		 * Verifies the existence of the ghost user.
		 */
		const _verifyGhostUserExists = Effect.fn(() =>
			_getUserById(GhostUserDefaults.id).pipe(Effect.map((user) => !!user))
		);

		/**
		 * Creates the ghost user if it does not already exist.
		 */
		const _createGhostUser = Effect.fn(() =>
			_getUserById(GhostUserDefaults.id).pipe(
				Effect.flatMap((user) =>
					user
						? Effect.succeed(user)
						: _createNewUser({
								...GhostUserDefaults,
								updatedAt: new Date().toISOString(),
								createdAt: new Date().toISOString(),
								emailVerified: false,
							})
				)
			)
		);

		/**
		 * Retrieves the ghost user.
		 */
		const _getGhostUser = Effect.fn(() =>
			_getUserById(GhostUserDefaults.id).pipe(
				Effect.flatMap((user) => (user ? Effect.succeed(user) : _createGhostUser()))
			)
		);

		/**
		 * Module for handling users.
		 */
		return {
			create: (input, rank) =>
				_createNewUserWithPermission(input, rank).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
			update: (input) =>
				_updateUserData(input).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
			searchUsersForUsernameOrEmail: (username?: string, email?: string) =>
				_searchForUsernameOrEmail(username, email).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
			ghost: {
				verifyExists: () =>
					_verifyGhostUserExists().pipe(
						Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
					),
				create: () =>
					_createGhostUser().pipe(
						Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
					),
				get: () =>
					_getGhostUser().pipe(
						Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
					),
			},
		};
	}
);

/**
 * Creates the SDK Auth Module.
 */
const makeAuthModule: Effect.Effect<AuthModule, never, DBClientLive | SDKUtilModule | SDKDefaults> =
	Effect.all({
		verifyEmail: makeVerifyEmailModule,
		oAuth: makeOAuthModule,
		permission: makePermissionModule,
		session: makeSessionModule,
		user: makeUserModule,
	});

/**
 * SDK Auth Module
 */
export class SDKAuthModule extends Context.Service<SDKAuthModule, AuthModule>()('SDKAuthModule') {
	/**
	 * Creates the SDK Auth Module layer.
	 */
	static Make = (
		deps: Layer.Layer<
			SDKUtilModule,
			StudioCMSSDKError,
			DBClientLive | StorageManagerResolver | CacheService | SDKDefaults
		>
	) => Layer.effect(this, makeAuthModule).pipe(Layer.provide(deps));
}
