import { developerConfig } from 'studiocms:config';
import routeConfig from 'virtual:studiocms/route-config';
import { DashboardAPIError } from '@withstudiocms/api-spec/dashboard';
import { CurrentUser, type LocalsSessionData } from '@withstudiocms/api-spec/middleware';
import { Effect } from 'effect';
import { Unauthorized } from 'effect/http-api/HttpApiError';

/**
 * Effect that checks if the Dashboard API is enabled.
 * Fails with a DashboardAPIError if it is not enabled.
 */
export const isDashboardApiEnabled: Effect.Effect<void, DashboardAPIError, never> =
	routeConfig.dashboardAPIEnabled
		? Effect.void
		: Effect.fail(
				new DashboardAPIError({
					error: 'Dashboard API is not enabled',
				})
			);

/**
 * Effect that checks if the Dashboard is in demo mode.
 * Fails with a DashboardAPIError if demo mode is enabled.
 */
export const isDashboardInDemoMode: Effect.Effect<void, DashboardAPIError, never> =
	developerConfig.demoMode === true
		? Effect.fail(
				new DashboardAPIError({
					error: 'Demo mode is enabled, this action is not allowed.',
				})
			)
		: Effect.void;

/**
 * Roles that can be checked for authorization.
 */
type IsAuthorized = 'isVisitor' | 'isEditor' | 'isAdmin' | 'isOwner';

/**
 * Effect that checks if the current user is authorized for the given role.
 * Fails with an Unauthorized error if the user is not authorized.
 */
export const isAuthorized = (
	role: IsAuthorized
): Effect.Effect<LocalsSessionData, Unauthorized, CurrentUser> =>
	CurrentUser.pipe(
		Effect.flatMap((userData) => {
			const isAuthorized = userData.userPermissionLevel[role];
			if (!userData.isLoggedIn || !userData.user || !isAuthorized)
				return Effect.fail(new Unauthorized());
			return Effect.succeed(userData);
		})
	);

/**
 * Common SDK error catch handlers.
 */
export const sdkCatchErrors = {
	DBClientInitializationError: () =>
		new DashboardAPIError({
			error: 'Failed to initialize database client',
		}),
	SDKInitializationError: () =>
		new DashboardAPIError({
			error: 'Failed to initialize SDK',
		}),
	StudioCMSSDKError: () =>
		new DashboardAPIError({
			error: 'Failed to initialize StudioCMS SDK',
		}),
};

/**
 * Common email verification error catch handlers.
 */
export const verifyEmailCatchErrors = {
	'effectify/smtp.SMTPError': () =>
		new DashboardAPIError({
			error: 'SMTP error occurred',
		}),
	StudioCMSCoreError: () =>
		new DashboardAPIError({
			error: 'StudioCMS Core error occurred',
		}),
};

/**
 * Catch cases for authentication kit errors.
 */
export const authKitCatchCases = {
	'@withstudiocms/auth-kit/src/errors.EncryptionError': () =>
		new DashboardAPIError({ error: 'Encryption error occurred.' }),
	'@withstudiocms/auth-kit/src/errors.SessionError': () =>
		new DashboardAPIError({ error: 'Session error occurred.' }),
	'@withstudiocms/auth-kit/src/errors.UserError': () =>
		new DashboardAPIError({ error: 'User error occurred.' }),
};

/**
 * Catch cases for create-related errors.
 */
export const createErrorCatchCases = {
	TemplateEngineError: () => new DashboardAPIError({ error: 'Template engine error' }),
	'@withstudiocms/auth-kit/src/errors.CheckIfUnsafeError': () =>
		new DashboardAPIError({ error: 'Error verifying username/password strength' }),
	'@withstudiocms/auth-kit/src/errors.PasswordError': () =>
		new DashboardAPIError({ error: 'Password error' }),
	HttpClientError: () => new DashboardAPIError({ error: 'HTTP client error' }),
	'effectify/scrypt.ScryptError': () => new DashboardAPIError({ error: 'Scrypt error' }),
};

/**
 * Ensures that the provided value is true.
 */
export const isValueTrue =
	(error: string) =>
	(value: boolean): Effect.Effect<boolean, DashboardAPIError, never> =>
		value !== true
			? Effect.fail(
					new DashboardAPIError({
						error,
					})
				)
			: Effect.succeed(true);

/**
 * Ensures that the provided value is not undefined.
 */
export const isNotUndefined =
	(error: string) =>
	<T>(value: T | undefined): Effect.Effect<T, DashboardAPIError, never> =>
		value === undefined
			? Effect.fail(
					new DashboardAPIError({
						error,
					})
				)
			: Effect.succeed(value);
