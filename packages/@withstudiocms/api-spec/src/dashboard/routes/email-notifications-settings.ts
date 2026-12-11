import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { DashboardAPIError } from '../errors';
import { EmailNotificationSettingsPayload, successResponseSchema } from '../schemas';

/**
 * Update Email Notifications Settings Endpoint
 *
 * This endpoint allows updating the email notifications settings for the StudioCMS instance.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const emailNotificationsSettingsPost = HttpApiEndpoint.post(
	'updateEmailNotificationsSettings',
	'/email-notifications-settings-site',
	{
		payload: EmailNotificationSettingsPayload,
		success: successResponseSchema,
		error: Schema.Union([
			DashboardAPIError.annotate({
				httpApiStatus: 403,
			}),
			DashboardAPIError.annotate({
				httpApiStatus: 500,
			}),
			Unauthorized.annotate({ httpApiStatus: 401 }),
		]),
	}
)
	.annotate(Title, 'Update Email Notifications Settings')
	.annotate(Summary, 'Update the email notifications settings for the StudioCMS instance')
	.annotate(
		Description,
		'Updates the email notifications settings for the StudioCMS instance.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance with appropriate permissions.'
	)
	.middleware(AstroLocalsMiddleware);
