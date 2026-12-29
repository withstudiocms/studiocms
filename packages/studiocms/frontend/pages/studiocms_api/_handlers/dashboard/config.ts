import { SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError, type UpdateConfigPayload } from '@withstudiocms/api-spec/dashboard';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import {
	isAuthorized,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	sdkCatchErrors,
} from './_shared';

/**
 * Validates that the login page background is provided when required
 */
const loginPageBackgroundRequired = (payload: typeof UpdateConfigPayload.Type) =>
	!payload.loginPageBackground
		? Effect.fail(
				new DashboardAPIError({
					error: 'Invalid input: loginPageBackground is required',
				})
			)
		: Effect.void;

/**
 * Validates that a custom login page image is provided when required
 */
const customLoginPageImageRequired = (payload: typeof UpdateConfigPayload.Type) =>
	payload.loginPageBackground === 'custom' && !payload.loginPageCustomImage
		? Effect.fail(
				new DashboardAPIError({
					error:
						'Invalid input: loginPageCustomImage is required when loginPageBackground is set to custom',
				})
			)
		: Effect.void;

/**
 * Handlers for the dashboard config API
 */
export const configHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'config',
	(handlers) =>
		handlers.handle('updateSiteConfig', ({ payload }) =>
			Effect.all([
				StudioCMSSDK,
				isAuthorized('isOwner'),
				isDashboardApiEnabled,
				isDashboardInDemoMode,
			]).pipe(
				Effect.flatMap(([{ UPDATE }]) =>
					loginPageBackgroundRequired(payload).pipe(
						Effect.andThen(customLoginPageImageRequired(payload)),
						Effect.andThen(UPDATE.siteConfig(payload)),
						Effect.andThen(
							Effect.succeed({
								message: 'Site configuration updated successfully',
							})
						)
					)
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
);
