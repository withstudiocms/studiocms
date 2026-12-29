/** biome-ignore-all lint/style/noNonNullAssertion: Non-null assertions are used intentionally in this file where the developer is confident that the value will not be null or undefined. */
import { VerifyEmail } from 'studiocms:auth/lib';
import type { SessionValidationResult, UserSessionData } from 'studiocms:auth/lib/types';
import type { MailerResponse } from 'studiocms:mailer';
import { authKitLive, SDKCoreLayer, verifyEmailLive } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError, type successResponseSchema } from '@withstudiocms/api-spec/dashboard';
import { AuthKit } from '@withstudiocms/auth-kit';
import type { UserData, UserSession } from '@withstudiocms/auth-kit/types';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type {
	tsEmailVerificationTokensSelect,
	tsPermissionsSelect,
} from '@withstudiocms/sdk/types';
import type { APIContext } from 'astro';
import { Effect } from 'effect';
import { HttpServerResponse } from 'effect/http';
import { HttpApiBuilder } from 'effect/http-api';
import { AstroAPIContext } from 'effectify/astro';
import { AuthSessionCookieName } from '#consts';
import {
	authKitCatchCases,
	isAuthorized,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	isNotUndefined,
	sdkCatchErrors,
	verifyEmailCatchErrors,
} from './_shared';

/**
 * Checks if the site configuration exists in the API context.
 */
const hasSiteInCtx = (ctx: APIContext): Effect.Effect<void, DashboardAPIError, never> =>
	!ctx.site
		? Effect.fail(new DashboardAPIError({ error: 'Site configuration not found' }))
		: Effect.void;

/**
 * Validates an email verification token against the stored token.
 */
const isVerificationTokenValid =
	(token: string) =>
	(
		verificationToken: tsEmailVerificationTokensSelect
	): Effect.Effect<void, DashboardAPIError, never> =>
		verificationToken.token === token
			? Effect.void
			: Effect.fail(new DashboardAPIError({ error: 'Invalid token' }));

/**
 * Response Data object for the verifySession endpoint. This defines the structure of the response that will be sent back to the client when verifying a user's session. It includes information about whether the user is logged in, their user details, permission level, and relevant route links for the dashboard.
 */
type ResponseData = {
	isLoggedIn: boolean;
	user: {
		id: string;
		name: string;
		email: string | null;
		avatar: string | null;
		username: string;
	} | null;
	permissionLevel: UserSessionData['permissionLevel'];
	routes: {
		logout: string;
		userProfile: string;
		contentManagement: string;
		dashboardIndex: string;
	};
};

/**
 * Response builder for the verifySession endpoint. This function constructs a standardized response object containing the user's authentication status, user information, permission level, and relevant route links. It is used to provide consistent responses for session verification requests, allowing the frontend to easily determine the user's session state and permissions.
 */
const responseBuilder = (
	context: APIContext,
	isLoggedIn: boolean,
	user: SessionValidationResult['user'],
	permissionLevel: UserSessionData['permissionLevel']
): ResponseData => ({
	isLoggedIn,
	user: user
		? {
				id: user.id,
				name: user.name,
				email: user.email || null,
				avatar: user.avatar || null,
				username: user.username,
			}
		: null,
	permissionLevel: permissionLevel,
	routes: {
		logout: context.locals.StudioCMS.routeMap.authLinks.logoutAPI,
		userProfile: context.locals.StudioCMS.routeMap.mainLinks.userProfile,
		contentManagement: context.locals.StudioCMS.routeMap.mainLinks.contentManagement,
		dashboardIndex: context.locals.StudioCMS.routeMap.mainLinks.dashboardIndex,
	},
});

/**
 * Builds the final verify response using the provided context, login status, and user information.
 * This function returns another function that takes the permission level and constructs the complete response.
 */
const buildFinalVerifyResponse =
	(context: APIContext, isLoggedIn: boolean, user: SessionValidationResult['user']) =>
	(permissionLevel: UserSessionData['permissionLevel']) =>
		responseBuilder(context, isLoggedIn, user, permissionLevel);

/**
 * Class representing an early return scenario for the verify session process.
 * This is used to encapsulate a pre-built response that should be returned immediately.
 */
class ShouldReturnEarly {
	readonly _tag = 'ShouldReturnEarly';
	responseBuilder: ResponseData;

	constructor(responseBuilder: ResponseData) {
		this.responseBuilder = responseBuilder;
	}
}

/**
 * Checks if the session can be verified with the Dashboard API.
 * If the Dashboard API is not enabled, it triggers an early return with a pre-built response.
 */
const canVerifySessionWithDashboardApi = (ctx: APIContext) =>
	isDashboardApiEnabled.pipe(
		Effect.catchTag('DashboardAPIError', () =>
			Effect.fail(new ShouldReturnEarly(responseBuilder(ctx, false, null, 'unknown')))
		)
	);

/**
 * Checks if a session token is present in the cookies.
 * If no session token is found, it triggers an early return with a pre-built response.
 */
const isSessionTokenPresent = (
	ctx: APIContext,
	originPathname: string
): Effect.Effect<string, ShouldReturnEarly, never> => {
	const sessionToken = ctx.cookies.get(AuthSessionCookieName)?.value;
	return sessionToken
		? Effect.succeed(sessionToken)
		: Effect.logInfo(
				`No session token found in cookies, returning unknown session status. Origin: ${originPathname}`
			).pipe(
				Effect.andThen(
					Effect.fail(new ShouldReturnEarly(responseBuilder(ctx, false, null, 'unknown')))
				)
			);
};

/**
 * Checks if a user session is present.
 * If no user session is found, it triggers an early return with a pre-built response.
 */
const isUserSessionPresent = (
	ctx: APIContext,
	originPathname: string,
	session: UserSession | null
): Effect.Effect<void, DashboardAPIError | ShouldReturnEarly, AuthKit> =>
	session === null
		? AuthKit.pipe(
				Effect.flatMap(({ Session }) => Session.deleteSessionTokenCookie(ctx)),
				Effect.catch(
					() =>
						new DashboardAPIError({
							error: 'Failed to delete invalid session token cookie',
						})
				),
				Effect.andThen(
					Effect.logInfo(
						`Session token is invalid or expired, deleting cookie. Origin: ${originPathname}`
					)
				),
				Effect.andThen(
					Effect.fail(new ShouldReturnEarly(responseBuilder(ctx, false, null, 'unknown')))
				)
			)
		: Effect.void;

/**
 * Checks if user data is present.
 * If no user data is found, it triggers an early return with a pre-built response.
 */
const isUserDataPresent = (
	ctx: APIContext,
	originPathname: string,
	userData: UserData | null
): Effect.Effect<UserData, ShouldReturnEarly, never> =>
	userData === null
		? Effect.logInfo(
				`No user data found, returning unknown session status. Origin: ${originPathname}`
			).pipe(
				Effect.andThen(
					Effect.fail(new ShouldReturnEarly(responseBuilder(ctx, false, null, 'unknown')))
				)
			)
		: Effect.succeed(userData);

/**
 * Validates the user's permission.
 * If the permission result is undefined, it triggers an early return with a pre-built response.
 */
const validateUserPermission =
	(originPathname: string, ctx: APIContext, user: UserData) =>
	(
		result: tsPermissionsSelect | undefined
	): Effect.Effect<tsPermissionsSelect, ShouldReturnEarly, never> =>
		result === undefined
			? Effect.logInfo(
					`Failed to retrieve permission status for user ${user.id}, returning unknown session status. Origin: ${originPathname}`
				).pipe(
					Effect.andThen(
						Effect.fail(new ShouldReturnEarly(responseBuilder(ctx, true, user, 'unknown')))
					)
				)
			: Effect.succeed(result);

/**
 * Checks if the mailer is enabled in the site configuration.
 * If the mailer is disabled, it fails with a DashboardAPIError.
 */
const isMailerEnabled = (ctx: APIContext): Effect.Effect<void, DashboardAPIError, never> =>
	ctx.locals.StudioCMS.siteConfig.data.enableMailer
		? Effect.void
		: Effect.fail(
				new DashboardAPIError({ error: 'Mailer is disabled, this action cannot be performed' })
			);

/**
 * Parses the response from the mailer service.
 * If the response indicates an error or is undefined, it fails with a DashboardAPIError.
 */
const parseVerificationResponse = (
	response: MailerResponse | undefined
): Effect.Effect<typeof successResponseSchema.Type, DashboardAPIError, never> =>
	response === undefined
		? Effect.fail(new DashboardAPIError({ error: 'No response from mailer' }))
		: 'error' in response
			? Effect.fail(new DashboardAPIError({ error: response.error }))
			: Effect.succeed({ message: response.message });

/**
 * Handlers for the verify endpoints of the StudioCMS Dashboard API.
 */
export const verifyEndpointHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'verifyEndpoints',
	(handlers) =>
		handlers
			.handle('verifyEmail', ({ query: { token, userId } }) =>
				Effect.all([
					StudioCMSSDK,
					VerifyEmail,
					AstroAPIContext,
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([{ AUTH, GET }, { getEmailVerificationRequest }, ctx]) =>
						hasSiteInCtx(ctx).pipe(
							Effect.andThen(getEmailVerificationRequest(userId)),
							Effect.flatMap(isNotUndefined('Verification token not found')),
							Effect.flatMap(isVerificationTokenValid(token)),
							Effect.andThen(GET.users.byId(userId)),
							Effect.flatMap(isNotUndefined('User not found')),
							Effect.flatMap(({ name, username }) =>
								AUTH.user.update({
									userId,
									userData: {
										id: userId,
										name,
										username,
										emailVerified: true,
									},
								})
							),
							Effect.andThen(AUTH.verifyEmail.delete(userId)),
							Effect.andThen(
								Effect.succeed(
									HttpServerResponse.redirect(
										new URL(
											ctx.locals.StudioCMS.routeMap.mainLinks.dashboardIndex,
											ctx.site?.toString()
										)
									)
								)
							)
						)
					),
					Effect.provide([SDKCoreLayer, verifyEmailLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
					})
				)
			)
			.handle('verifySession', ({ payload: { originPathname } }) =>
				Effect.all([AuthKit, StudioCMSSDK, AstroAPIContext]).pipe(
					Effect.flatMap(([{ Session }, { AUTH }, ctx]) =>
						canVerifySessionWithDashboardApi(ctx).pipe(
							Effect.andThen(isSessionTokenPresent(ctx, originPathname)),
							Effect.flatMap(Session.validateSessionToken),
							Effect.flatMap(({ session, user }) =>
								isUserSessionPresent(ctx, originPathname, session).pipe(
									Effect.andThen(isUserDataPresent(ctx, originPathname, user)),
									Effect.map(({ id }) => id),
									Effect.flatMap(AUTH.permission.currentStatus),
									Effect.flatMap(validateUserPermission(originPathname, ctx, user!)),
									Effect.map(({ rank }) => rank),
									Effect.map(buildFinalVerifyResponse(ctx, true, user))
								)
							)
						)
					),
					Effect.provide([SDKCoreLayer, authKitLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...authKitCatchCases,
						ShouldReturnEarly: (error) => Effect.succeed(error.responseBuilder),
					})
				)
			)
			.handle('resendVerifyEmail', ({ payload: { userId } }) =>
				Effect.all([
					StudioCMSSDK,
					VerifyEmail,
					AstroAPIContext,
					isAuthorized('isAdmin'),
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([{ AUTH }, verifier, ctx]) =>
						isMailerEnabled(ctx).pipe(
							Effect.andThen(AUTH.verifyEmail.create(userId)),
							Effect.andThen(verifier.sendVerificationEmail(userId)),
							Effect.flatMap(parseVerificationResponse)
						)
					),
					Effect.provide([SDKCoreLayer, verifyEmailLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
						TemplateEngineError: () =>
							new DashboardAPIError({
								error: 'Template engine error occurred',
							}),
						VerifyEmailError: () =>
							new DashboardAPIError({
								error: 'Verify email error occurred',
							}),
					})
				)
			)
);
