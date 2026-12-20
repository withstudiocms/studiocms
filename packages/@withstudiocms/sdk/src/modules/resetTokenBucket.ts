import type { DBCallbackFailure } from '@withstudiocms/kysely';
import type { DatabaseError } from '@withstudiocms/kysely/core/errors';
import { Context, Effect, Layer, Schema } from 'effect';
import type { CacheService } from 'effectify/cache';
import type { DeleteResult } from 'kysely';
import { DBClientLive, type SDKDefaults, type StorageManagerResolver } from '../context';
import { KillSwitch, StudioCMSSDKError } from '../errors';
import { StudioCMSUserResetTokens } from '../tables';
import type { JwtVerificationResult, tsUserResetTokens } from '../types';
import { SDKUtilModule } from './util';

/**
 * Module for managing reset token buckets.
 */
export interface ResetTokenBucketModule {
	/**
	 * Creates a new reset token for the specified user.
	 *
	 * @param userId - The ID of the user for whom to create the reset token.
	 * @returns An effect yielding the created reset token record.
	 */
	new: (
		userId: string
	) => Effect.Effect<tsUserResetTokens['Select']['Type'], StudioCMSSDKError, never>;
	/**
	 * Deletes the reset token for the specified user.
	 *
	 * @param userId - The ID of the user for whom to delete the reset token.
	 * @returns An effect yielding the result of the delete operation.
	 */
	delete: (input: string) => Effect.Effect<DeleteResult[], StudioCMSSDKError, never>;
	/**
	 * Checks if the specified reset token is valid.
	 *
	 * @param token - The reset token to check.
	 * @returns An effect yielding a boolean indicating whether the token is valid.
	 */
	check: (token: string) => Effect.Effect<boolean, StudioCMSSDKError, never>;
}

/**
 * Factory function to create the SDK reset token bucket module.
 */
const makeSdkResetTokenBucketModule: Effect.Effect<
	ResetTokenBucketModule,
	never,
	DBClientLive | SDKUtilModule
> = Effect.gen(function* () {
	const [
		{ withCodec, withEncoder },
		{
			Generators: { generateToken, testToken },
		},
	] = yield* Effect.all([DBClientLive, SDKUtilModule]);

	// =======================================================
	// DB Operations
	// =======================================================

	/**
	 * Creates a new reset token record in the database.
	 *
	 * @param data - The reset token data to insert.
	 * @returns An effect yielding the inserted reset token record.
	 */
	const _createNewToken = withCodec({
		encoder: StudioCMSUserResetTokens.Insert,
		decoder: StudioCMSUserResetTokens.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSUserResetTokens').values(data).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSUserResetTokens')
						.selectAll()
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Deletes the reset token record for the specified user ID.
	 *
	 * @param userId - The ID of the user whose reset token should be deleted.
	 * @returns An effect yielding the result of the delete operation.
	 */
	const _deleteTokenByUserId = withEncoder({
		encoder: Schema.String,
		callbackFn: (db, userId) =>
			db((client) =>
				client.deleteFrom('StudioCMSUserResetTokens').where('userId', '=', userId).execute()
			),
	});

	/**
	 * Retrieves the reset token record for the specified user ID.
	 *
	 * @param userId - The ID of the user whose reset token should be retrieved.
	 * @returns An effect yielding the reset token record or undefined if not found.
	 */
	const _getTokenByUserId = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSUserResetTokens.Select),
		callbackFn: (db, userId) =>
			db((client) =>
				client
					.selectFrom('StudioCMSUserResetTokens')
					.selectAll()
					.where('userId', '=', userId)
					.executeTakeFirst()
			),
	});

	// =======================================================
	// Helpers
	// =======================================================

	/**
	 * Creates a new reset token record for the specified user.
	 *
	 * @param userId - The ID of the user for whom to create the reset token.
	 * @returns An effect yielding the created reset token record.
	 */
	const _createUserResetToken = Effect.fn((userId: string) =>
		generateToken(userId).pipe(
			Effect.flatMap((token) =>
				_createNewToken({
					id: crypto.randomUUID(),
					userId,
					token,
				})
			),
			Effect.catch((error) => new StudioCMSSDKError(error))
		)
	);

	/**
	 * Checks if the specified reset token is valid.
	 *
	 * @param token - The reset token to check.
	 * @returns An effect yielding a boolean indicating whether the token is valid.
	 */
	const _checkIfValid = Effect.fn(
		(token: JwtVerificationResult): Effect.Effect<JwtVerificationResult, KillSwitch, never> =>
			!token.isValid || !token.userId ? Effect.fail(new KillSwitch()) : Effect.succeed(token)
	);

	/**
	 * Retrieves the reset token information for the specified user ID.
	 *
	 * @param userId - The ID of the user whose reset token information to retrieve.
	 * @returns An effect yielding the reset token record or undefined if not found.
	 */
	const _getTokenInfo = Effect.fn(
		({
			userId,
		}: JwtVerificationResult): Effect.Effect<
			typeof StudioCMSUserResetTokens.Select.Type | undefined,
			DBCallbackFailure | DatabaseError | KillSwitch,
			never
		> => (userId ? _getTokenByUserId(userId) : Effect.fail(new KillSwitch()))
	);

	/**
	 * Verifies if the retrieved reset token matches the provided token.
	 *
	 * @param token - The reset token to verify.
	 * @returns An effect yielding a boolean indicating whether the tokens match.
	 */
	const _verifyTokenMatch = (token: string) =>
		Effect.fn(
			(
				resetToken?: typeof StudioCMSUserResetTokens.Select.Type
			): Effect.Effect<boolean, KillSwitch, never> =>
				resetToken ? Effect.succeed(resetToken.token === token) : Effect.fail(new KillSwitch())
		);

	/**
	 * Checks if the specified reset token is valid.
	 *
	 * @param token - The reset token to check.
	 * @returns An effect yielding a boolean indicating whether the token is valid.
	 */
	const _checkToken = Effect.fn((token: string) =>
		testToken(token).pipe(
			Effect.flatMap(_checkIfValid),
			Effect.flatMap(_getTokenInfo),
			Effect.flatMap(_verifyTokenMatch(token)),
			Effect.catchTag('KillSwitch', () => Effect.succeed(false)),
			Effect.catch((error) => Effect.fail(new StudioCMSSDKError(error)))
		)
	);

	// =======================================================
	// Reset Token Bucket Operations
	// =======================================================

	/**
	 * Reset Token Bucket Module
	 */
	return {
		new: _createUserResetToken,
		delete: (input: string) =>
			_deleteTokenByUserId(input).pipe(
				Effect.catch((error) => Effect.fail(new StudioCMSSDKError(error)))
			),
		check: _checkToken,
	};
});

/**
 * SDK Reset Token Bucket Module
 */
export class SDKResetTokenBucketModule extends Context.Service<
	SDKResetTokenBucketModule,
	ResetTokenBucketModule
>()('SDKResetTokenBucketModule') {
	/**
	 * Creates an instance of the SDK Reset Token Bucket Module.
	 */
	static Make = (
		deps: Layer.Layer<
			SDKUtilModule,
			StudioCMSSDKError,
			DBClientLive | CacheService | StorageManagerResolver | SDKDefaults
		>
	) => Layer.effect(this, makeSdkResetTokenBucketModule).pipe(Layer.provide(deps));
}
