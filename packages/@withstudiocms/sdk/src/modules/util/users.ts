import { Context, Effect, Layer } from 'effect';
import { DBClientLive, SDKDefaults } from '../../context.js';
import { StudioCMSSDKError } from '../../errors.js';
import type { CombinedRank, SingleRank, tsPermissionsSelect, tsUsersSelect } from '../../types.js';

/**
 * Helper function to wrap user-related operations with error handling.
 *
 * @param _try - A function that performs the desired operation.
 * @returns An Effect that either succeeds with the result of the operation or fails with a UsersError.
 */
export const useUsersError = <T>(_try: () => T) =>
	Effect.try({
		try: _try,
		catch: (error) => new StudioCMSSDKError({ cause: error }),
	});

/**
 * Users Module Interface
 */
export interface UsersModule {
	/**
	 * Verifies the rank of users based on the provided permissions and rank.
	 *
	 * @param users - An array of user objects to be verified.
	 * @param permissions - An array of permission objects that include user ranks.
	 * @param rank - The rank to be verified against the permissions.
	 * @returns An array of objects containing the id and name of users with the specified rank.
	 */
	verifyRank: (
		users: readonly tsUsersSelect[],
		permissions: readonly tsPermissionsSelect[],
		rank: string
	) => Effect.Effect<SingleRank[], StudioCMSSDKError, never>;
	/**
	 * Combines a given rank with an array of user ranks.
	 *
	 * @param rank - The rank to be combined with each user.
	 * @param users - An array of user ranks to be combined with the given rank.
	 * @returns An array of combined ranks, where each element includes the given rank and the properties of a user rank.
	 */
	combineRanks: (
		rank: string,
		users: SingleRank[]
	) => Effect.Effect<CombinedRank[], StudioCMSSDKError, never>;
	/**
	 * Clears all references to a user across various database tables.
	 *
	 * @param userId - The ID of the user whose references are to be cleared.
	 * @returns A boolean indicating whether the operation was successful.
	 */
	clearUserReferences: (userId: string) => Effect.Effect<boolean, StudioCMSSDKError, never>;
}

/**
 * Factory function for creating the SDKUsers service
 */
const makeSdkUsersService = Effect.gen(function* () {
	const [{ GhostUserDefaults }, { effectDb }] = yield* Effect.all([SDKDefaults, DBClientLive]);

	const verifyRank = Effect.fn(
		(users: readonly tsUsersSelect[], permissions: readonly tsPermissionsSelect[], rank: string) =>
			useUsersError(() => {
				const filteredUsers = permissions.filter((user) => user.rank === rank);
				const permitted: SingleRank[] = [];

				for (const user of filteredUsers) {
					const foundUser = users.find((u) => u.id === user.user);

					if (foundUser) {
						permitted.push({ id: foundUser.id, name: foundUser.name });
					}
				}

				return permitted;
			})
	);

	const combineRanks = Effect.fn((rank: string, users: SingleRank[]) =>
		useUsersError(() => users.map((user) => ({ ...user, rank })) as CombinedRank[])
	);

	const clearUserReferences = Effect.fn(
		function* (userId: string) {
			// Execute all delete operations
			yield* Effect.all([
				...[
					{
						table: 'StudioCMSUserResetTokens' as const,
						lhs: 'userId' as const,
					},
					{
						table: 'StudioCMSOAuthAccounts' as const,
						lhs: 'userId' as const,
					},
					{
						table: 'StudioCMSPermissions' as const,
						lhs: 'user' as const,
					},
					{
						table: 'StudioCMSSessionTable' as const,
						lhs: 'userId' as const,
					},
				].map(({ table, lhs }) =>
					effectDb((db) => db.deleteFrom(table).where(lhs, '=', userId).executeTakeFirstOrThrow())
				),
				...[
					{
						table: 'StudioCMSDiffTracking' as const,
						lhs: 'userId' as const,
						update: { userId: GhostUserDefaults.id },
					},
					{
						table: 'StudioCMSPageData' as const,
						lhs: 'authorId' as const,
						update: { authorId: GhostUserDefaults.id },
					},
				].map(({ table, lhs, update }) =>
					effectDb((db) =>
						db.updateTable(table).set(update).where(lhs, '=', userId).executeTakeFirstOrThrow()
					)
				),
			]);

			// Indicate successful completion
			return true;
		},
		Effect.catch((cause) => new StudioCMSSDKError(cause))
	);

	return {
		verifyRank,
		combineRanks,
		clearUserReferences,
	};
});

/**
 * SDKUsers service class
 */
export class SDKUsers extends Context.Service<SDKUsers, UsersModule>()(
	'@withstudiocms/sdk/src/modules/util/users.SDKUsers'
) {
	/**
	 * Make method for creating the SDKUsers service layer
	 */
	static Make = (): Layer.Layer<SDKUsers, never, SDKDefaults | DBClientLive> =>
		Layer.effect(this, makeSdkUsersService);
}
