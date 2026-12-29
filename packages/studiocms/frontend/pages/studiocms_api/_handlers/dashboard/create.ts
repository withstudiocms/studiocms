import { Mailer } from 'studiocms:mailer';
import { Notifications } from 'studiocms:notifier';
import { notifierLive, runtimeDepsLive, SDKCoreLayer } from 'studiocms:runtime';
import templateEngine, { type TemplateEngineError } from 'studiocms:template-engine';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { type CreateUserBaseSchema, DashboardAPIError } from '@withstudiocms/api-spec/dashboard';
import { AstroAPIContext, type LocalsSessionData } from '@withstudiocms/api-spec/middleware';
import { AuthKit } from '@withstudiocms/auth-kit';
import {
	type AvailablePermissionRanks,
	availablePermissionRanks,
} from '@withstudiocms/auth-kit/types';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type { StudioCMSSDKError } from '@withstudiocms/sdk/errors.js';
import type { StudioCMSSiteConfig } from '@withstudiocms/sdk/types';
import type { APIContext } from 'astro';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { ValidRanks } from '#consts';
import { isValidEmail } from '#schemas';
import { generateResetLink } from '../../_utils/generate-reset-link';
import {
	authKitCatchCases,
	createErrorCatchCases,
	isAuthorized,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	isNotUndefined,
	sdkCatchErrors,
	verifyEmailCatchErrors,
} from './_shared';

/**
 * Checks if the given rank is valid.
 * Fails with a DashboardAPIError if the rank is invalid.
 */
const isRankValid = (
	rank: AvailablePermissionRanks
): Effect.Effect<AvailablePermissionRanks, DashboardAPIError, never> =>
	!ValidRanks.has(rank) || rank === 'unknown'
		? Effect.fail(new DashboardAPIError({ error: 'Invalid rank' }))
		: Effect.succeed(rank);

/**
 * Checks if the caller has the required permission rank.
 * Fails with a DashboardAPIError if the caller's rank is insufficient.
 */
const doesCallerHavePermission =
	(caller: LocalsSessionData) =>
	(targetRank: AvailablePermissionRanks): Effect.Effect<void, DashboardAPIError, never> =>
		availablePermissionRanks.indexOf(targetRank) >=
		availablePermissionRanks.indexOf(caller.permissionLevel)
			? Effect.fail(new DashboardAPIError({ error: 'Insufficient permission' }))
			: Effect.void;

/**
 * Validates the base user fields.
 */
const validateBaseUserFields = (payload: (typeof CreateUserBaseSchema)['Type']) =>
	Effect.all([AuthKit, StudioCMSSDK]).pipe(
		Effect.flatMap(([{ User }, sdk]) =>
			Effect.all({
				username: User.verifyUsernameInput(payload.username).pipe(
					Effect.flatMap((result) =>
						result !== true
							? Effect.fail(new DashboardAPIError({ error: result }))
							: Effect.succeed(payload.username)
					)
				),
				email: Effect.succeed(isValidEmail(payload.email)).pipe(
					Effect.flatMap((result) =>
						!result.success
							? Effect.fail(new DashboardAPIError({ error: result.error.message }))
							: Effect.succeed(result)
					),
					Effect.flatMap((result) =>
						sdk.AUTH.user.searchUsersForUsernameOrEmail(undefined, result.data)
					),
					Effect.flatMap(({ emailSearch, usernameSearch }) =>
						emailSearch.length > 0
							? Effect.fail(new DashboardAPIError({ error: 'Email already in use' }))
							: usernameSearch.length > 0
								? Effect.fail(new DashboardAPIError({ error: 'Username already in use' }))
								: Effect.succeed(payload.email)
					)
				),
				displayname: Effect.succeed(payload.displayname),
				rank: isRankValid(payload.rank),
			})
		)
	);

/**
 * Creates a password if it is undefined.
 */
const createPasswordIfUndefined = (
	password: string | undefined
): Effect.Effect<string, StudioCMSSDKError, StudioCMSSDK> =>
	password === undefined
		? StudioCMSSDK.pipe(Effect.flatMap((sdk) => sdk.UTIL.Generators.generateRandomPassword(12)))
		: Effect.succeed(password);

/**
 * Validates the password strength.
 * Fails with a DashboardAPIError if the password is weak.
 */
const validatePassword = (password: string | undefined) =>
	AuthKit.pipe(
		Effect.flatMap(({ Password }) =>
			createPasswordIfUndefined(password).pipe(
				Effect.flatMap(Password.verifyPasswordStrength),
				Effect.flatMap((result) =>
					result !== true
						? Effect.fail(new DashboardAPIError({ error: result }))
						: Effect.succeed(password as string)
				)
			)
		)
	);

/**
 * Checks if the site config exists in the API context.
 * Fails with a DashboardAPIError if the site config is not found.
 */
const hasSiteConfig = (
	context: APIContext
): Effect.Effect<StudioCMSSiteConfig, DashboardAPIError, never> =>
	context.locals.StudioCMS.siteConfig.data !== undefined
		? Effect.succeed(context.locals.StudioCMS.siteConfig.data)
		: Effect.fail(new DashboardAPIError({ error: 'Site config not found' }));

/**
 * Checks if the mailer is enabled in the site config.
 * Fails with a NoMailerEnabled error if the mailer is not enabled.
 */
const hasMailerEnabled =
	(config: StudioCMSSiteConfig) =>
	(resetLink: URL): Effect.Effect<URL, NoMailerEnabled, never> =>
		config.enableMailer ? Effect.succeed(resetLink) : Effect.fail(new NoMailerEnabled(resetLink));

/**
 * Renders the user invite email template.
 */
const renderUserInviteTemplate = (
	config: StudioCMSSiteConfig,
	resetLink: URL
): Effect.Effect<string, StudioCMSSDKError | TemplateEngineError, StudioCMSSDK> =>
	templateEngine.pipe(
		Effect.flatMap((engine) =>
			engine.render('userInvite', {
				site: {
					title: config.title,
					description: config.description,
					icon: config.siteIcon ?? undefined,
				},
				data: { link: resetLink.toString() },
			})
		)
	);

/**
 * Tests the mailer connection.
 * Fails with a DashboardAPIError if the connection cannot be verified.
 */
const testMailer = Mailer.pipe(
	Effect.flatMap((mailer) =>
		mailer.verifyMailConnection.pipe(
			Effect.flatMap((res) =>
				'error' in res
					? Effect.fail(
							new DashboardAPIError({
								error: 'Failed to send verification email',
							})
						)
					: Effect.void
			)
		)
	)
);

/**
 * Sends a user invite email.
 */
const sendUserInviteEmail = (email: string, siteConfig: StudioCMSSiteConfig) => (html: string) =>
	Mailer.pipe(
		Effect.flatMap((mailer) =>
			mailer.sendMail({
				to: email,
				subject: `You have been invited to join ${siteConfig.title}!`,
				html,
			})
		),
		Effect.flatMap((res) =>
			'error' in res
				? Effect.fail(
						new DashboardAPIError({
							error: 'Failed to send invitation email',
						})
					)
				: Effect.void
		)
	);

/**
 * Error class indicating that no mailer is enabled.
 */
class NoMailerEnabled {
	readonly _tag = 'NoMailerEnabled';
	readonly resetLink: URL;

	constructor(resetLink: URL) {
		this.resetLink = resetLink;
	}
}

/**
 * Creates the handlers for the dashboard API.
 */
export const createHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'create',
	(handlers) =>
		handlers
			.handle('createUser', ({ payload }) =>
				Effect.all([
					StudioCMSSDK,
					AuthKit,
					Notifications,
					validateBaseUserFields(payload),
					validatePassword(payload.password),
					isAuthorized('isAdmin'),
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(
						([
							sdk,
							{ User },
							notifier,
							{ displayname, email, rank, username },
							password,
							adminData,
						]) =>
							doesCallerHavePermission(adminData)(rank).pipe(
								Effect.andThen(User.createLocalUser(displayname, username, email, password)),
								Effect.flatMap((newUser) =>
									sdk.UPDATE.permissions({
										user: newUser.id,
										rank,
									})
								),
								Effect.andThen(notifier.sendAdminNotification('new_user', username)),
								Effect.andThen(Effect.succeed({ message: 'User created successfully' }))
							)
					),
					Effect.provide(runtimeDepsLive),
					Effect.catchTags({
						...sdkCatchErrors,
						...authKitCatchCases,
						...verifyEmailCatchErrors,
						...createErrorCatchCases,
					})
				)
			)
			.handle('createUserInvite', ({ payload }) =>
				Effect.all([
					StudioCMSSDK,
					Notifications,
					validateBaseUserFields(payload),
					AstroAPIContext,
					isAuthorized('isAdmin'),
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(
						([sdk, notifier, { displayname, email, rank, username }, ctx, adminData]) =>
							doesCallerHavePermission(adminData)(rank).pipe(
								Effect.andThen(
									hasSiteConfig(ctx).pipe(
										Effect.flatMap((siteConfig) =>
											sdk.AUTH.user
												.create(
													{
														username: username,
														email: email,
														name: displayname,
														emailVerified: false,
														id: crypto.randomUUID(),
														createdAt: new Date().toISOString(),
														updatedAt: new Date().toISOString(),
													},
													rank
												)
												.pipe(
													Effect.flatMap(({ id }) => sdk.resetTokenBucket.new(id)),
													Effect.map(generateResetLink),
													Effect.tap(() => notifier.sendAdminNotification('new_user', username)),
													Effect.flatMap(hasMailerEnabled(siteConfig)),
													Effect.flatMap((resetLink) =>
														testMailer.pipe(
															Effect.andThen(renderUserInviteTemplate(siteConfig, resetLink)),
															Effect.flatMap(sendUserInviteEmail(email, siteConfig))
														)
													)
												)
										)
									)
								)
							)
					),
					Effect.andThen(Effect.succeed({ message: 'User invite link sent successfully' })),
					Effect.catchTag('NoMailerEnabled', ({ resetLink }) =>
						Effect.succeed({ message: resetLink.toString() })
					),
					Effect.provide(runtimeDepsLive),
					Effect.catchTags({
						...sdkCatchErrors,
						...authKitCatchCases,
						...verifyEmailCatchErrors,
						'@withstudiocms/auth-kit/src/errors.CheckIfUnsafeError': () =>
							new DashboardAPIError({
								error: 'Unsafe operation detected',
							}),
						TemplateEngineError: () =>
							new DashboardAPIError({
								error: 'Template engine error occurred',
							}),
					})
				)
			)
			.handle('createPasswordResetLink', ({ payload: { userId } }) =>
				Effect.all([
					StudioCMSSDK,
					isAuthorized('isAdmin'),
					Notifications,
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([sdk, adminData, notifier]) =>
						sdk.GET.users.byId(userId).pipe(
							Effect.flatMap(isNotUndefined('User not found')),
							Effect.flatMap((targetUser) =>
								isNotUndefined('User not found')(targetUser.permissionsData?.rank).pipe(
									Effect.flatMap(isRankValid),
									Effect.flatMap(doesCallerHavePermission(adminData)),
									Effect.andThen(sdk.resetTokenBucket.new(userId)),
									Effect.flatMap((result) =>
										notifier
											.sendAdminNotification('user_updated', targetUser.username)
											.pipe(Effect.as(result))
									)
								)
							)
						)
					),
					Effect.provide([SDKCoreLayer, notifierLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
						TemplateEngineError: () => new DashboardAPIError({ error: 'Template engine error' }),
					})
				)
			)
);
