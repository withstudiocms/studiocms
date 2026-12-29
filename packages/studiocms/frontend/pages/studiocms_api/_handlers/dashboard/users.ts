import { Notifications } from 'studiocms:notifier';
import { notifierLive, SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError, type UsersDeletePayload } from '@withstudiocms/api-spec/dashboard';
import type { LocalsSessionData } from '@withstudiocms/api-spec/middleware';
import {
	type AvailablePermissionRanks,
	availablePermissionRanks,
} from '@withstudiocms/auth-kit/types';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type { CombinedUserData, DeletionResult } from '@withstudiocms/sdk/types';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { ValidRanks } from '#consts';
import {
	isAuthorized,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	isNotUndefined,
	sdkCatchErrors,
	verifyEmailCatchErrors,
} from './_shared';

/**
 * Validates if the provided rank is valid.
 */
const isRankParamValid = (
	rank: AvailablePermissionRanks
): Effect.Effect<void, DashboardAPIError, never> =>
	!ValidRanks.has(rank) || rank === 'unknown'
		? Effect.fail(
				new DashboardAPIError({
					error: `Invalid permission rank provided: ${rank}`,
				})
			)
		: Effect.void;

/**
 * Checks if the admin user has sufficient permissions to update the target user's rank.
 */
const permissionCheck =
	(adminUser: AvailablePermissionRanks, targetNewRank: AvailablePermissionRanks) =>
	(targetUser: CombinedUserData): Effect.Effect<CombinedUserData, DashboardAPIError, never> => {
		const adminPerms = availablePermissionRanks.indexOf(adminUser);
		const targetPerms = availablePermissionRanks.indexOf(
			targetUser.permissionsData?.rank ?? 'unknown'
		);
		const targetNewPerms = availablePermissionRanks.indexOf(targetNewRank);
		if (adminPerms === -1 || targetPerms === -1 || targetNewPerms === -1) {
			return Effect.fail(
				new DashboardAPIError({
					error: 'Invalid permission rank provided',
				})
			);
		}
		if (adminPerms <= targetPerms || adminPerms <= targetNewPerms) {
			return Effect.fail(
				new DashboardAPIError({
					error: 'Insufficient permission rank to perform this action',
				})
			);
		}
		return Effect.succeed(targetUser);
	};

/**
 * Checks if the editing user is either editing their own data or is an admin.
 */
const isEditingSelfOrIsAdmin =
	(id: string) =>
	(editingUser: LocalsSessionData): Effect.Effect<void, DashboardAPIError, never> =>
		id !== editingUser.user?.id && !editingUser.userPermissionLevel.isAdmin
			? Effect.fail(
					new DashboardAPIError({
						error: "Cannot cannot modify another user's notification preferences",
					})
				)
			: Effect.void;

/**
 * Confirms that the provided username matches the confirmation.
 */
const confirmUsername = (
	username: string,
	usernameConfirm: string
): Effect.Effect<void, DashboardAPIError, never> =>
	username !== usernameConfirm
		? Effect.fail(
				new DashboardAPIError({
					error: 'Username confirmation does not match',
				})
			)
		: Effect.void;

/**
 * Handles the result of a user deletion operation.
 */
const handleDeletionResult = (
	result: DeletionResult
): Effect.Effect<DeletionResult, DashboardAPIError, never> =>
	result.status === 'success'
		? Effect.succeed(result)
		: Effect.fail(
				new DashboardAPIError({
					error: 'Failed to delete user',
				})
			);

/**
 * Validates a generic condition and returns an effect.
 */
const validateCondition = (
	condition: boolean,
	errorMessage: string
): Effect.Effect<void, DashboardAPIError, never> =>
	!condition
		? Effect.fail(
				new DashboardAPIError({
					error: errorMessage,
				})
			)
		: Effect.void;

/**
 * Validates if the target user can be acted upon by the admin user.
 */
const isTargetValid =
	(
		{ userId, username }: Pick<typeof UsersDeletePayload.Type, 'userId' | 'username'>,
		adminUser: LocalsSessionData
	) =>
	(targetUser: CombinedUserData) =>
		validateCondition(
			targetUser.username === username,
			'Username confirmation does not match target user'
		).pipe(
			Effect.andThen(
				// biome-ignore lint/style/noNonNullAssertion: this is already validated
				validateCondition(adminUser.user!.id !== userId, 'You cannot delete your own account.')
			),
			Effect.andThen(
				validateCondition(
					availablePermissionRanks.indexOf(adminUser.permissionLevel) >=
						availablePermissionRanks.indexOf(targetUser.permissionsData?.rank || 'unknown'),
					'You do not have permission to delete this user.'
				)
			),
			Effect.andThen(
				targetUser.permissionsData?.rank !== 'owner'
					? Effect.void
					: StudioCMSSDK.pipe(
							Effect.flatMap(({ GET }) => GET.users.all()),
							Effect.map(
								(allUsers) => allUsers.filter((u) => u.permissionsData?.rank === 'owner').length
							),
							Effect.flatMap((ownerCount) =>
								ownerCount <= 1
									? Effect.fail(
											new DashboardAPIError({
												error: 'Cannot delete the last owner account.',
											})
										)
									: Effect.void
							)
						)
			)
		);

/**
 * Users API handlers.
 */
export const usersHandlers = HttpApiBuilder.group(StudioCMSDashboardApiSpec, 'users', (handlers) =>
	handlers
		.handle('updateUser', ({ payload: { id, rank, emailVerified } }) =>
			Effect.all([
				StudioCMSSDK,
				Notifications,
				isAuthorized('isAdmin'),
				isDashboardApiEnabled,
				isDashboardInDemoMode,
				isRankParamValid(rank),
			]).pipe(
				Effect.flatMap(([sdk, notifier, adminUser]) =>
					sdk.GET.users.byId(id).pipe(
						Effect.flatMap(isNotUndefined('User not found')),
						Effect.flatMap(permissionCheck(adminUser.permissionLevel, rank)),
						Effect.flatMap(({ name, username }) =>
							sdk.UPDATE.permissions({ user: id, rank }).pipe(
								Effect.andThen(
									sdk.AUTH.user.update({
										userId: id,
										userData: { id, name, username, emailVerified },
									})
								),
								Effect.andThen(
									Effect.all([
										notifier.sendUserNotification('account_updated', id),
										notifier.sendAdminNotification('user_updated', username),
									])
								)
							)
						)
					)
				),
				Effect.andThen(Effect.succeed({ message: 'User updated successfully' })),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags({
					...sdkCatchErrors,
					...verifyEmailCatchErrors,
					TemplateEngineError: () =>
						new DashboardAPIError({
							error: 'Template engine error occurred',
						}),
				})
			)
		)
		.handle('updateUserNotifications', ({ payload: { id, notifications } }) =>
			Effect.all([
				StudioCMSSDK,
				isAuthorized('isVisitor').pipe(Effect.flatMap(isEditingSelfOrIsAdmin(id))),
				isDashboardApiEnabled,
				isDashboardInDemoMode,
			]).pipe(
				Effect.flatMap(([sdk]) =>
					sdk.GET.users.byId(id).pipe(
						Effect.flatMap(isNotUndefined('User not found')),
						Effect.flatMap((existingUser) =>
							sdk.AUTH.user.update({
								userId: id,
								userData: {
									id,
									name: existingUser.name,
									username: existingUser.username,
									emailVerified: existingUser.emailVerified,
									notifications,
								},
							})
						)
					)
				),
				Effect.andThen(Effect.succeed({ message: 'User notifications updated successfully' })),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('deleteUser', ({ payload: { userId, username, usernameConfirm } }) =>
			Effect.all([
				StudioCMSSDK,
				Notifications,
				isAuthorized('isAdmin'),
				isDashboardApiEnabled,
				isDashboardInDemoMode,
				confirmUsername(username, usernameConfirm),
			]).pipe(
				Effect.flatMap(([sdk, notifier, adminUser]) =>
					sdk.GET.users.byId(userId).pipe(
						Effect.flatMap(isNotUndefined('User not found')),
						Effect.flatMap(isTargetValid({ userId, username }, adminUser)),
						Effect.andThen(sdk.DELETE.user(userId)),
						Effect.flatMap(handleDeletionResult),
						Effect.flatMap((result) =>
							notifier.sendAdminNotification('user_deleted', username).pipe(Effect.as(result))
						),
						Effect.map((result) => ({ message: result.message || 'User deleted successfully' }))
					)
				),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags({
					...sdkCatchErrors,
					...verifyEmailCatchErrors,
					TemplateEngineError: () =>
						Effect.fail(
							new DashboardAPIError({
								error: 'Template engine error encountered.',
							})
						),
				})
			)
		)
);
