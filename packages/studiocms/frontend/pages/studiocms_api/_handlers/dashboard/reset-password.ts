import { Notifications } from 'studiocms:notifier';
import { authKitLive, notifierLive, SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError } from '@withstudiocms/api-spec/dashboard';
import { AuthKit } from '@withstudiocms/auth-kit';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import {
	authKitCatchCases,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	isNotUndefined,
	isValueTrue,
	sdkCatchErrors,
} from './_shared';

/**
 * Confirms that the provided password and confirmation match.
 */
const confirmPassword = ({
	confirm_password,
	password,
}: {
	password: string;
	confirm_password: string;
}): Effect.Effect<string, DashboardAPIError, never> =>
	confirm_password !== password
		? Effect.fail(
				new DashboardAPIError({
					error: 'Passwords do not match',
				})
			)
		: Effect.succeed(password);

/**
 * Resolves the password response from the password strength verification.
 */
const resolvePasswordResponse =
	(result: string) =>
	(res: string | true): Effect.Effect<string, DashboardAPIError, never> =>
		res !== true
			? Effect.fail(
					new DashboardAPIError({
						error: 'Password does not meet strength requirements',
					})
				)
			: Effect.succeed(result);

/**
 * Handlers for resetting the password in the StudioCMS dashboard.
 */
export const resetPasswordHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'resetPassword',
	(handlers) =>
		handlers.handle('resetPassword', ({ payload }) =>
			Effect.all([
				StudioCMSSDK,
				AuthKit,
				Notifications,
				isDashboardApiEnabled,
				isDashboardInDemoMode,
			]).pipe(
				Effect.flatMap(([sdk, { Password }, notifier]) =>
					Effect.all({
						hashedPassword: confirmPassword(payload).pipe(
							Effect.flatMap(Password.verifyPasswordStrength),
							Effect.flatMap(resolvePasswordResponse(payload.password)),
							Effect.flatMap(Password.hashPassword),
							Effect.catch((error) =>
								error instanceof DashboardAPIError
									? Effect.fail(error)
									: Effect.fail(
											new DashboardAPIError({
												error: 'Failed to hash password',
											})
										)
							)
						),
						isTokenValid: sdk.resetTokenBucket
							.check(payload.token)
							.pipe(Effect.flatMap(isValueTrue('Invalid reset token'))),
						targetUserId: sdk.UTIL.Generators.testToken(payload.token).pipe(
							Effect.map((tokenInfo) => tokenInfo.userId),
							Effect.flatMap(isNotUndefined('Invalid reset token'))
						),
					}).pipe(
						Effect.flatMap(({ hashedPassword, targetUserId }) =>
							sdk.GET.users.byId(targetUserId).pipe(
								Effect.flatMap(isNotUndefined('User not found')),
								Effect.flatMap((userData) =>
									sdk.AUTH.user
										.update({
											userId: targetUserId,
											userData: {
												id: targetUserId,
												name: userData.name,
												username: userData.username,
												emailVerified: userData.emailVerified,
												password: hashedPassword,
											},
										})
										.pipe(
											Effect.andThen(sdk.resetTokenBucket.delete(targetUserId)),
											Effect.andThen(
												Effect.all([
													notifier.sendUserNotification('account_updated', targetUserId),
													notifier.sendAdminNotification('user_updated', userData.username),
												])
											)
										)
								)
							)
						)
					)
				),
				Effect.andThen(Effect.succeed({ message: 'Password reset successfully' })),
				Effect.provide([SDKCoreLayer, authKitLive, notifierLive]),
				Effect.catchTags({
					...sdkCatchErrors,
					...authKitCatchCases,
					'effectify/smtp.SMTPError': () =>
						new DashboardAPIError({
							error: 'SMTP error occurred',
						}),
					TemplateEngineError: () =>
						new DashboardAPIError({
							error: 'Template engine error occurred',
						}),
					StudioCMSCoreError: () =>
						new DashboardAPIError({
							error: 'StudioCMS core error occurred',
						}),
				})
			)
		)
);
