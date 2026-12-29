import routeConfig from 'virtual:studiocms/route-config';
import { RestAPIError } from '@withstudiocms/api-spec/rest-api';
import { Effect } from 'effect';

/**
 * Checks if the REST API is enabled.
 * Fails with a RestAPIError if it is disabled.
 */
export const isRestApiEnabled: Effect.Effect<void, RestAPIError, never> = routeConfig.restAPIEnabled
	? Effect.void
	: Effect.fail(new RestAPIError({ error: 'REST API is disabled' }));

/**
 * Fails with a RestAPIError if the value is undefined.
 */
export const undefinedMeansFail =
	(error: string) =>
	<T>(val: T | undefined): Effect.Effect<T, RestAPIError, never> =>
		val === undefined ? Effect.fail(new RestAPIError({ error })) : Effect.succeed(val);

/**
 * Fails with a RestAPIError if the value has a draft flag set to true.
 */
export const draftMeansFail =
	(error: string) =>
	<T extends { draft?: boolean }>(val: T): Effect.Effect<T, RestAPIError, never> =>
		val.draft ? Effect.fail(new RestAPIError({ error })) : Effect.succeed(val);

/**
 * Catches SDK errors and maps them to REST API errors.
 */
export const sdkCatchErrors = {
	DBClientInitializationError: () =>
		new RestAPIError({ error: 'Database client initialization error' }),
	SDKInitializationError: () => new RestAPIError({ error: 'SDK initialization error' }),
	StudioCMSSDKError: () => new RestAPIError({ error: 'StudioCMS SDK error' }),
};

/**
 * Catches notifier errors and maps them to REST API errors.
 */
export const notifierCatchErrors = {
	'effectify/smtp.SMTPError': () => new RestAPIError({ error: 'SMTP error' }),
	TemplateEngineError: () => new RestAPIError({ error: 'Template engine error' }),
	StudioCMSCoreError: () => new RestAPIError({ error: 'StudioCMS core error' }),
};

/**
 * Combines SDK and notifier catch errors into a single object.
 */
export const sdkAndNotifierCatchErrors = {
	...sdkCatchErrors,
	...notifierCatchErrors,
};

/**
 * Catches AuthKit errors and maps them to REST API errors.
 */
export const authKitCatchErrors = {
	'@withstudiocms/auth-kit/src/errors.CheckIfUnsafeError': () =>
		new RestAPIError({ error: 'Unsafe user fields detected' }),
	'@withstudiocms/auth-kit/src/errors.EncryptionError': () =>
		new RestAPIError({ error: 'Encryption error occurred' }),
	'@withstudiocms/auth-kit/src/errors.PasswordError': () =>
		new RestAPIError({ error: 'Password error occurred' }),
	'@withstudiocms/auth-kit/src/errors.SessionError': () =>
		new RestAPIError({ error: 'Session error occurred' }),
	'@withstudiocms/auth-kit/src/errors.UserError': () =>
		new RestAPIError({ error: 'User error occurred' }),
	'effectify/scrypt.ScryptError': () => new RestAPIError({ error: 'Scrypt error occurred' }),
	HttpClientError: () => new RestAPIError({ error: 'HTTP client error occurred' }),
};
