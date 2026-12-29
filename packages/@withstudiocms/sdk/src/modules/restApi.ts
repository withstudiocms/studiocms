import { Context, Effect, Layer, Schema } from 'effect';
import type { CacheService } from 'effectify/cache';
import type { DeleteResult } from 'kysely';
import { DBClientLive, type SDKDefaults, type StorageManagerResolver } from '../context';
import { StudioCMSSDKError } from '../errors';
import { StudioCMSAPIKeys, StudioCMSPermissions } from '../tables';
import type { tsAPIKeys } from '../types';
import { SDKUtilModule } from './util';

/**
 * REST API module interface and implementation for StudioCMS SDK.
 */
export interface RestApiModule {
	/**
	 * REST API related operations.
	 */
	tokens: {
		/**
		 * Retrieves all API tokens for a specific user.
		 *
		 * @param userId - The ID of the user whose tokens are to be retrieved.
		 * @returns An Effect that resolves to an array of API keys for the user.
		 * @throws {LibSQLDatabaseError} If a database error occurs during the operation.
		 */
		get: (
			input: string
		) => Effect.Effect<readonly tsAPIKeys['Select']['Type'][], StudioCMSSDKError, never>;
		/**
		 * Creates a new API token for a user with the specified description.
		 *
		 * @param userId - The ID of the user for whom to create the token.
		 * @param description - A description for the API key.
		 * @returns An Effect that resolves to the created API key record.
		 * @throws {LibSQLDatabaseError} If a database error occurs during the operation.
		 */
		new: (
			userId: string,
			description: string
		) => Effect.Effect<tsAPIKeys['Select']['Type'], StudioCMSSDKError, never>;
		/**
		 * Deletes an API token for a user by its ID.
		 *
		 * @param userId - The ID of the user whose token is to be deleted.
		 * @param tokenId - The ID of the API token to delete.
		 * @returns An Effect that resolves when the token is successfully deleted.
		 * @throws {LibSQLDatabaseError} If a database error occurs during the operation.
		 */
		delete: (input: {
			readonly userId: string;
			readonly tokenId: string;
		}) => Effect.Effect<DeleteResult[], StudioCMSSDKError, never>;
		/**
		 * Verifies an API token and retrieves associated user information.
		 *
		 * @param key - The API token to verify.
		 * @returns An Effect that resolves to user information if the token is valid, or false if invalid.
		 */
		verify: (key: string) => Effect.Effect<
			| false
			| {
					userId: string;
					key: string;
					rank: 'owner' | 'admin' | 'editor' | 'visitor' | 'unknown';
			  },
			StudioCMSSDKError,
			never
		>;
	};
}

/**
 * Creates an instance of the REST API module for the StudioCMS SDK.
 */
const makeSdkRestApiModule: Effect.Effect<RestApiModule, never, DBClientLive | SDKUtilModule> =
	Effect.gen(function* () {
		const [
			{ withCodec, withEncoder },
			{
				Generators: { generateToken },
			},
		] = yield* Effect.all([DBClientLive, SDKUtilModule]);

		// ===========================================================
		// DB Operations
		// ===========================================================

		/**
		 * Retrieves all API tokens for a specific user.
		 *
		 * @param userId - The ID of the user whose tokens are to be retrieved.
		 */
		const _getTokensForUser = withCodec({
			encoder: Schema.String,
			decoder: Schema.Array(StudioCMSAPIKeys.Select),
			callbackFn: (db, userId) =>
				db((client) =>
					client.selectFrom('StudioCMSAPIKeys').selectAll().where('userId', '=', userId).execute()
				),
		});

		/**
		 * Creates a new API token for a specific user.
		 *
		 * @param tokenData - The data for the new token to be created.
		 */
		const _newToken = withCodec({
			encoder: StudioCMSAPIKeys.Insert,
			decoder: StudioCMSAPIKeys.Select,
			callbackFn: (db, tokenData) =>
				db((client) =>
					client.transaction().execute(async (trx) => {
						await trx.insertInto('StudioCMSAPIKeys').values(tokenData).executeTakeFirstOrThrow();

						return await trx
							.selectFrom('StudioCMSAPIKeys')
							.selectAll()
							.where('id', '=', tokenData.id)
							.executeTakeFirstOrThrow();
					})
				),
		});

		/**
		 * Deletes an API token for a specific user.
		 *
		 * @param userId - The ID of the user whose token is to be deleted.
		 * @param tokenId - The ID of the token to be deleted.
		 */
		const _deleteToken = withEncoder({
			encoder: Schema.Struct({
				userId: Schema.String,
				tokenId: Schema.String,
			}),
			callbackFn: (db, { userId, tokenId }) =>
				db((client) =>
					client
						.deleteFrom('StudioCMSAPIKeys')
						.where('userId', '=', userId)
						.where('id', '=', tokenId)
						.execute()
				),
		});

		/**
		 * Retrieves an API key by its unique identifier.
		 *
		 * @param key - The unique identifier of the API key to retrieve.
		 */
		const _getByKey = withCodec({
			encoder: Schema.String,
			decoder: Schema.UndefinedOr(StudioCMSAPIKeys.Select),
			callbackFn: (db, key) =>
				db((client) =>
					client
						.selectFrom('StudioCMSAPIKeys')
						.selectAll()
						.where('key', '=', key)
						.executeTakeFirst()
				),
		});

		/**
		 * Retrieves the permissions associated with a specific user ID.
		 *
		 * @param userId - The ID of the user whose permissions are to be retrieved.
		 */
		const _getKeyPermissions = withCodec({
			encoder: Schema.String,
			decoder: Schema.UndefinedOr(StudioCMSPermissions.Select),
			callbackFn: (db, userId) =>
				db((client) =>
					client
						.selectFrom('StudioCMSPermissions')
						.selectAll()
						.where('user', '=', userId)
						.executeTakeFirst()
				),
		});

		// ===========================================================
		// Helpers
		// ===========================================================

		/**
		 * Creates a new API token for a user with the specified description.
		 *
		 * @param userId - The ID of the user for whom to create the token.
		 * @param description - A description for the API key.
		 * @returns An Effect that resolves to the created API key record.
		 */
		const _createNewTokenForUser = Effect.fn((userId: string, description: string) =>
			generateToken(userId, true)
				.pipe(
					Effect.flatMap((key) =>
						_newToken({
							id: crypto.randomUUID(),
							key,
							userId,
							description,
							creationDate: new Date().toISOString(),
						})
					)
				)
				.pipe(Effect.catch((error) => new StudioCMSSDKError(error)))
		);

		/**
		 * Verifies an API token and retrieves associated user information.
		 *
		 * @param key - The API token to verify.
		 * @returns An Effect that resolves to user information if the token is valid, or false if invalid.
		 */
		const _verifyToken = Effect.fn((key: string) =>
			Effect.gen(function* () {
				const apiKeyRecord = yield* _getByKey(key);
				if (!apiKeyRecord) return false;
				const permissionsRecord = yield* _getKeyPermissions(apiKeyRecord.userId);
				if (!permissionsRecord) return false;
				return {
					userId: apiKeyRecord.userId,
					key: apiKeyRecord.key,
					rank: permissionsRecord.rank,
				};
			}).pipe(Effect.catch((error) => new StudioCMSSDKError(error)))
		);

		// ===========================================================
		// Final Module
		// ===========================================================

		const tokens: RestApiModule['tokens'] = {
			get: (input) =>
				_getTokensForUser(input).pipe(Effect.catch((error) => new StudioCMSSDKError(error))),
			new: _createNewTokenForUser,
			delete: (input) =>
				_deleteToken(input).pipe(Effect.catch((error) => new StudioCMSSDKError(error))),
			verify: _verifyToken,
		};

		return { tokens };
	});

/**
 * SDKRestApiModule class for the StudioCMS SDK.
 */
export class SDKRestApiModule extends Context.Service<SDKRestApiModule, RestApiModule>()(
	'SDKRestApiModule'
) {
	/**
	 * Creates a new instance of the SDKRestApiModule with the provided dependencies.
	 *
	 * @param deps - The layer containing the required dependencies.
	 * @returns A layer that provides the SDKRestApiModule.
	 */
	static Make = (
		deps: Layer.Layer<
			SDKUtilModule,
			StudioCMSSDKError,
			DBClientLive | CacheService | StorageManagerResolver | SDKDefaults
		>
	) => Layer.effect(this, makeSdkRestApiModule).pipe(Layer.provide(deps));
}
