/* v8 ignore start */

/*

  This file is excluded from v8 coverage reports because it is not
  feasible to test the middleware in a unit test environment.

  The middleware relies on the full application context and
  interactions that are better suited for integration or end-to-end testing.

*/

import crypto from 'node:crypto';
import { VerifyEmail } from 'studiocms:auth/lib';
import config, { dashboardConfig } from 'studiocms:config';
import { defaultLang } from 'studiocms:i18n';
import { StudioCMSRoutes } from 'studiocms:lib';
import { authKitLive, SDKCoreLayer, verifyEmailLive } from 'studiocms:runtime';
import SCMSUiVersion from 'studiocms:ui/version';
import SCMSVersion from 'studiocms:version';
import { AuthKit } from '@withstudiocms/auth-kit';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type { APIContext } from 'astro';
import { Config, Effect, Layer, Logger, pipe, References, Schema } from 'effect';
import { defineDataMiddleware, MiddlewareError } from 'effectify/astro/data-middleware';
import { defineMiddlewareRouter } from 'effectify/astro/middleware';
import { STUDIOCMS_EDITOR_CSRF_COOKIE_NAME } from '#consts';
import { getUserPermissions, makeFallbackSiteConfig, SetLocal, setLocals } from './utils.js';

// Load the log level from the configuration and apply it as a layer
type EffectLogLevel = Effect.Success<ReturnType<typeof Config.LogLevel>>;
const defaultLogLevel = (
	config.logLevel === 'Warning' ? 'Warn' : config.logLevel
) as EffectLogLevel;

/**
 * Layer for setting the log level in the middleware.
 * Uses the configured log level or falls back to the default.
 */
const LogLevelLive = Layer.effect(
	References.MinimumLogLevel,
	Config.withDefault(Config.LogLevel('STUDIOCMS_LOGLEVEL'), defaultLogLevel).pipe(
		Effect.catchTag('ConfigError', () => Effect.succeed<EffectLogLevel>(defaultLogLevel)),
		Effect.tap((level) => Effect.log(`StudioCMS Middleware Log Level set to: ${level}`)),
		Effect.provide(Logger.layer([Logger.consolePretty()]))
	)
);

// Import the dashboard route override from the configuration
// If no override is set, it defaults to 'dashboard'
// This allows for flexibility in the dashboard route without hardcoding it
const dashboardRoute = dashboardConfig.dashboardRouteOverride || 'dashboard';

/**
 * Helper function to create a standard 200 OK response.
 *
 * This function is used to return a successful response from the middleware when access is granted.
 * It simplifies the response creation process and ensures consistency across the middleware handlers.
 *
 * @returns A Response object with a 200 OK status.
 */
const okResponse = () => new Response(null, { status: 200 });

/**
 * Helper function to set the editor CSRF token as a cookie.
 *
 * This function sets the CSRF token in the context's cookies with appropriate security settings.
 * It ensures the token is HTTP-only, has the correct path, same-site policy, and secure flag based on the request protocol.
 *
 * @param context - The API context from Astro.
 * @returns A function that takes a token string and sets it as a cookie.
 */
const setEditorCSRFToken = (context: APIContext) => (token: string) =>
	Effect.sync(() => {
		context.cookies.set(STUDIOCMS_EDITOR_CSRF_COOKIE_NAME, token, {
			httpOnly: true,
			path: '/',
			sameSite: 'strict',
			secure: (() => {
				if (context.url.protocol === 'https:') return true;
				const xfp = context.request.headers.get('x-forwarded-proto')?.toLowerCase() ?? '';
				return xfp
					.split(',')
					.map((s) => s.trim())
					.includes('https');
			})(),
		});
		return token;
	});

/**
 * Class representing an early continuation in the middleware sequence.
 * This is used to short-circuit the middleware and return an early response.
 */
class ContinueEarly {
	readonly _tag = 'ContinueEarly';
	okResponse: Response;

	constructor(okResponse: Response) {
		this.okResponse = okResponse;
	}
}

/**
 * Helper function to check a condition and either succeed with a value or continue early.
 *
 * This function is used to enforce conditions in the middleware sequence. If the condition is true,
 * it succeeds with the provided value. If the condition is false, it fails with a ContinueEarly instance,
 * allowing the middleware to short-circuit and return an early response.
 *
 * @param condition - The condition to check.
 * @param value - The value to succeed with if the condition is true.
 * @param okResponse - The response to use if continuing early.
 * @returns An Effect that either succeeds with the value or fails with ContinueEarly.
 */
const isTrueOrContinueEarly = <T>(
	condition: boolean,
	value: T,
	okResponse: Response
): Effect.Effect<T, ContinueEarly, never> =>
	condition ? Effect.succeed(value) : Effect.fail(new ContinueEarly(okResponse));

/**
 * User permission levels in ascending order.
 */
const levels = ['visitor', 'editor', 'admin', 'owner'];

/**
 * Main middleware sequence for StudioCMS.
 *
 * This middleware sets up the base context locals for StudioCMS, including the generator version,
 * site configuration, route map, and default language. It also handles user session data,
 * email verification status, and user permission levels for the dashboard routes.
 * Additionally, it manages CSRF token setup for the editor and ensures that the user is authenticated
 * for dashboard routes, redirecting to the login page if not authenticated.
 */
export const onRequest = defineMiddlewareRouter([
	{
		/**
		 * Middleware function to handle the main locals setup for StudioCMS.
		 * This middleware sets the base context locals for StudioCMS, including the generator version,
		 * site configuration, route map, and default language.
		 */
		includePaths: ['/**'],
		excludePaths: ['/_studiocms-devapps/**', '/_web-vitals**'],
		priority: 1,
		handler: Effect.fn((context, next) =>
			StudioCMSSDK.pipe(
				Effect.flatMap(({ GET, MIDDLEWARES: { verifyCache } }) =>
					pipe(
						['/studiocms_api/dashboard/verify-session'].includes(context.url.pathname)
							? Effect.void
							: verifyCache(),
						Effect.andThen(Effect.all([GET.latestVersion(), GET.siteConfig()])),
						Effect.flatMap(([latestVersion, siteConfig]) =>
							setLocals(context, SetLocal.GENERAL, {
								SCMSGenerator: `StudioCMS v${SCMSVersion}`,
								SCMSUiGenerator: `StudioCMS UI v${SCMSUiVersion}`,
								siteConfig: siteConfig ?? makeFallbackSiteConfig(),
								routeMap: StudioCMSRoutes,
								defaultLang,
								latestVersion,
							})
						),
						Effect.andThen(Effect.promise(() => next()))
					)
				),
				Effect.provide(SDKCoreLayer)
			)
		),
	},
	{
		/**
		 * Middleware function to handle the main route for the dashboard.
		 * This middleware sets up the user session data, email verification status,
		 * and user permission levels for the dashboard routes.
		 */
		includePaths: [`/${dashboardRoute}/**`, '/studiocms_api/**'],
		priority: 2,
		handler: Effect.fn((context, next) =>
			Effect.all([AuthKit, VerifyEmail]).pipe(
				Effect.flatMap(([{ User }, { isEmailVerificationEnabled }]) =>
					Effect.all([User.getUserData(context), isEmailVerificationEnabled()]).pipe(
						Effect.flatMap(([userSessionData, emailVerificationEnabled]) =>
							getUserPermissions(userSessionData).pipe(
								Effect.flatMap((userPermissionLevel) =>
									setLocals(context, SetLocal.SECURITY, {
										userSessionData,
										emailVerificationEnabled: emailVerificationEnabled ?? false,
										userPermissionLevel,
									})
								)
							)
						)
					)
				),
				Effect.andThen(Effect.promise(() => next())),
				Effect.provide([authKitLive, verifyEmailLive])
			)
		),
	},
	{
		includePaths: [`/${dashboardRoute}/**`],
		excludePaths: [
			`/${dashboardRoute}/login`,
			`/${dashboardRoute}/login/**`,
			`/${dashboardRoute}/signup`,
			`/${dashboardRoute}/signup/**`,
			`/${dashboardRoute}/logout`,
			`/${dashboardRoute}/logout/**`,
			`/${dashboardRoute}/forgot-password`,
			`/${dashboardRoute}/forgot-password/**`,
			`/${dashboardRoute}/password-reset`,
			`/${dashboardRoute}/password-reset/**`,
		],
		priority: 3,
		handler: defineDataMiddleware(
			Schema.Struct({
				'x-required-role': Schema.optional(
					Schema.Literals(['owner', 'admin', 'editor', 'visitor', 'none'])
				),
				'x-redirect-url': Schema.optional(Schema.String),
			}),
			Effect.fn((context, data) =>
				AuthKit.pipe(
					Effect.flatMap(({ User }) =>
						Effect.logDebug('Data middleware received headers:', data).pipe(
							Effect.andThen(
								Effect.succeed({
									requiredRole: data['x-required-role'] ?? 'none',
									redirectUrl: data['x-redirect-url'] ?? `/${dashboardRoute}`,
								})
							),
							Effect.tap(({ requiredRole }) =>
								requiredRole === 'none'
									? Effect.logDebug(
											'No required role specified, allowing access without authentication'
										).pipe(Effect.andThen(Effect.fail(new ContinueEarly(okResponse()))))
									: Effect.void
							),
							Effect.flatMap(({ redirectUrl, requiredRole }) =>
								(context.locals.StudioCMS.security?.userSessionData
									? Effect.succeed(context.locals.StudioCMS.security?.userSessionData)
									: User.getUserData(context)
								).pipe(
									Effect.flatMap((userSessionData) =>
										isTrueOrContinueEarly(
											userSessionData.isLoggedIn,
											userSessionData,
											context.redirect(StudioCMSRoutes.authLinks.loginURL)
										).pipe(
											Effect.flatMap(({ permissionLevel }) =>
												levels.indexOf(requiredRole) < levels.indexOf(permissionLevel)
													? Effect.logDebug('User has required permissions, allowing access').pipe(
															Effect.andThen(Effect.succeed(okResponse()))
														)
													: Effect.logDebug(
															`User does not have required permissions (user level: ${permissionLevel}, required level: ${requiredRole}), redirecting to:`,
															redirectUrl
														).pipe(
															Effect.andThen(
																Effect.fail(new ContinueEarly(context.redirect(redirectUrl)))
															)
														)
											)
										)
									)
								)
							)
						)
					),
					Effect.provide([authKitLive, LogLevelLive]),
					Effect.catchTag('ContinueEarly', (error) => Effect.succeed(error.okResponse)),
					Effect.catch(
						(cause) => new MiddlewareError({ message: 'Failed to get user data', cause })
					)
				)
			)
		),
	},
	{
		/**
		 * Middleware function to handle the CSRF token setup for the editor.
		 * This middleware generates a CSRF token, sets it as a cookie, and updates the context locals
		 * with the CSRF token for use in the editor.
		 */
		includePaths: [`/${dashboardRoute}/content-management/edit/**`],
		priority: 4,
		handler: Effect.fn((context, next) =>
			Effect.succeed(crypto.randomBytes(32).toString('hex')).pipe(
				Effect.flatMap(setEditorCSRFToken(context)),
				Effect.flatMap((csrfToken) =>
					setLocals(context, SetLocal.PLUGINS, {
						editorCSRFToken: csrfToken,
					})
				),
				Effect.andThen(Effect.promise(() => next()))
			)
		),
	},
]);
/* v8 ignore stop */
