import { Notifications } from 'studiocms:notifier';
import { authKitLive, notifierLive, SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import {
	type BasicUserProfileUpdate,
	DashboardAPIError,
	type PasswordProfileUpdate,
} from '@withstudiocms/api-spec/dashboard';
import { CurrentUser } from '@withstudiocms/api-spec/middleware';
import { AuthKit } from '@withstudiocms/auth-kit';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { isValidEmail } from '#schemas';
import {
	authKitCatchCases,
	isAuthorized,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	sdkCatchErrors,
	verifyEmailCatchErrors,
} from './_shared';

/**
 * Handles basic user profile updates such as name, email, and username.
 */
const handleBasicUpdate = Effect.fn(function* (data: (typeof BasicUserProfileUpdate.Type)['data']) {
	const [sdk, { user }, { User }] = yield* Effect.all([StudioCMSSDK, CurrentUser, AuthKit]);

	if (!data.name || data.name.trim() === '') {
		return yield* new DashboardAPIError({ error: 'Name cannot be empty' });
	}

	if (!data.email || data.email.trim() === '') {
		return yield* new DashboardAPIError({ error: 'Email cannot be empty' });
	}

	if (!data.username || data.username.trim() === '') {
		return yield* new DashboardAPIError({ error: 'Username cannot be empty' });
	}

	const verifyUsernameResponse = yield* User.verifyUsernameInput(data.username).pipe(
		Effect.catch(
			(err) =>
				new DashboardAPIError({
					error: `Failed to verify username: ${(err as Error).message}`,
				})
		)
	);

	if (verifyUsernameResponse !== true) {
		return yield* new DashboardAPIError({ error: verifyUsernameResponse });
	}

	const checkEmail = isValidEmail(data.email);

	if (!checkEmail.success) {
		return yield* new DashboardAPIError({
			error: `Invalid email address: ${checkEmail.error.message}`,
		});
	}

	const { usernameSearch, emailSearch } = yield* sdk.AUTH.user.searchUsersForUsernameOrEmail(
		data.username,
		checkEmail.data
	);

	if (user?.username !== data.username && usernameSearch.length > 0) {
		return yield* new DashboardAPIError({ error: 'Username is already taken' });
	}

	if (user?.email !== data.email && emailSearch.length > 0) {
		return yield* new DashboardAPIError({ error: 'Email is already taken' });
	}

	yield* sdk.AUTH.user.update({
		// biome-ignore lint/style/noNonNullAssertion: user is guaranteed to be non-null at this point
		userId: user!.id,
		userData: {
			// biome-ignore lint/style/noNonNullAssertion: user is guaranteed to be non-null at this point
			...user!,
			...data,
		},
	});

	return {
		message: 'Profile updated successfully',
	};
});

/**
 * Handles user password updates.
 */
const handlePasswordUpdate = Effect.fn(function* (
	data: (typeof PasswordProfileUpdate.Type)['data']
) {
	const [sdk, { user }, notifier, { Password }] = yield* Effect.all([
		StudioCMSSDK,
		CurrentUser,
		Notifications,
		AuthKit,
	]);

	const { currentPassword, newPassword, confirmNewPassword } = data;

	if (!currentPassword && user?.password) {
		return yield* new DashboardAPIError({ error: 'Current password is required' });
	}

	if (!newPassword) {
		return yield* new DashboardAPIError({ error: 'New password is required' });
	}

	if (currentPassword && user?.password) {
		const isValid = yield* Password.verifyPasswordHash(user.password, currentPassword).pipe(
			Effect.catch(
				(err) =>
					new DashboardAPIError({
						error: `Failed to verify current password: ${(err as Error).message}`,
					})
			)
		);
		if (!isValid) {
			return yield* new DashboardAPIError({ error: 'Current password is incorrect' });
		}
	}

	if (!confirmNewPassword) {
		return yield* new DashboardAPIError({ error: 'Please confirm the new password' });
	}

	if (newPassword !== confirmNewPassword) {
		return yield* new DashboardAPIError({
			error: 'New password and confirmation do not match',
		});
	}

	const verifyPasswordResponse = yield* Password.verifyPasswordStrength(newPassword).pipe(
		Effect.catch(
			(err) =>
				new DashboardAPIError({
					error: `Failed to verify password strength: ${(err as Error).message}`,
				})
		)
	);

	if (verifyPasswordResponse !== true) {
		return yield* new DashboardAPIError({ error: verifyPasswordResponse });
	}

	const userUpdate = {
		password: yield* Password.hashPassword(newPassword).pipe(
			Effect.catch(
				(err) =>
					new DashboardAPIError({
						error: `Failed to hash new password: ${(err as Error).message}`,
					})
			)
		),
	};

	if (user) {
		yield* sdk.AUTH.user.update({
			userId: user.id,
			userData: {
				id: user.id,
				name: user.name,
				username: user.username,
				emailVerified: user.emailVerified,
				...userUpdate,
			},
		});

		yield* Effect.all([
			notifier.sendUserNotification('account_updated', user.id),
			notifier.sendAdminNotification('user_updated', user.username),
		]).pipe(
			Effect.catch(
				(err) =>
					new DashboardAPIError({
						error: `Failed to send notifications: ${(err as Error).message}`,
					})
			)
		);
	}

	return {
		message: 'Password updated successfully',
	};
});

/**
 * Handles user avatar updates.
 */
const handleAvatarUpdate = Effect.gen(function* () {
	const [sdk, { user }, notifier, { User }] = yield* Effect.all([
		StudioCMSSDK,
		CurrentUser,
		Notifications,
		AuthKit,
	]);
	if (user !== null) {
		const userEmail = user.email;
		if (userEmail === null || userEmail === undefined) {
			return yield* new DashboardAPIError({
				error: 'User email is required to generate avatar',
			});
		}
		yield* User.createUserAvatar(userEmail).pipe(
			Effect.flatMap((newAvatar) =>
				Effect.all([
					sdk.AUTH.user.update({
						userId: user.id,
						userData: {
							id: user.id,
							name: user.name,
							username: user.username,
							emailVerified: user.emailVerified,
							avatar: newAvatar,
						},
					}),
					notifier.sendUserNotification('account_updated', user.id).pipe(
						Effect.catch(
							(err) =>
								new DashboardAPIError({
									error: `Failed to send user notification: ${(err as Error).message}`,
								})
						)
					),
					notifier.sendAdminNotification('user_updated', user.username).pipe(
						Effect.catch(
							(err) =>
								new DashboardAPIError({
									error: `Failed to send admin notification: ${(err as Error).message}`,
								})
						)
					),
				])
			),
			Effect.catch(
				(err) =>
					new DashboardAPIError({
						error: `Failed to update avatar: ${(err as Error).message}`,
					})
			)
		);

		return {
			message: 'Avatar updated successfully',
		};
	}

	return yield* new DashboardAPIError({
		error: 'Failed to update avatar',
	});
});

/**
 * Groups all profile-related API handlers.
 */
export const profileHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'profile',
	(handlers) =>
		handlers.handle('updateUserProfile', ({ payload }) =>
			Effect.all([isDashboardApiEnabled, isDashboardInDemoMode, isAuthorized('isVisitor')]).pipe(
				Effect.flatMap(() => {
					switch (payload.mode) {
						case 'basic':
							return handleBasicUpdate(payload.data);
						case 'password':
							return handlePasswordUpdate(payload.data);
						case 'avatar':
							return handleAvatarUpdate;
						default:
							return Effect.fail(
								new DashboardAPIError({
									error: 'Invalid Update mode.',
								})
							);
					}
				}),
				Effect.provide([SDKCoreLayer, notifierLive, authKitLive]),
				Effect.catchTags({
					...sdkCatchErrors,
					...authKitCatchCases,
					...verifyEmailCatchErrors,
					TemplateEngineError: () =>
						new DashboardAPIError({
							error: 'Template engine error occurred',
						}),
				})
			)
		)
);
