import { SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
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
 * Handlers for email notifications related API endpoints
 */
export const emailNotificationHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'emailNotifications',
	(handlers) =>
		handlers.handle('updateEmailNotificationsSettings', ({ payload }) =>
			Effect.all([
				StudioCMSSDK,
				isAuthorized('isOwner'),
				isDashboardApiEnabled,
				isDashboardInDemoMode,
			]).pipe(
				Effect.flatMap(([{ notificationSettings }]) => notificationSettings.site.update(payload)),
				Effect.andThen(
					Effect.succeed({
						message: 'Notification settings updated',
					})
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
);
