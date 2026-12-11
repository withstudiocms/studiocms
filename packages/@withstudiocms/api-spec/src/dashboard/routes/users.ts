import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { DashboardAPIError } from '../errors';
import {
	successResponseSchema,
	UpdateUserNotificationsPayload,
	UsersDeletePayload,
	UsersPostPayload,
} from '../schemas';

/**
 * Update User Notifications Endpoint
 *
 * This endpoint allows updating the notification settings for the logged-in user in the StudioCMS dashboard.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const updateUserNotificationsPost = HttpApiEndpoint.post(
	'updateUserNotifications',
	'/update-user-notifications',
	{
		payload: UpdateUserNotificationsPayload,
		success: successResponseSchema,
		error: Schema.Union([
			DashboardAPIError.annotate({
				httpApiStatus: 403,
			}),
			DashboardAPIError.annotate({
				httpApiStatus: 404,
			}),
			DashboardAPIError.annotate({
				httpApiStatus: 500,
			}),
			Unauthorized.annotate({ httpApiStatus: 401 }),
		]),
	}
)
	.annotate(Title, 'Update User Notifications')
	.annotate(Summary, 'Update the notification settings for the logged-in user')
	.annotate(
		Description,
		'Updates the notification settings for the logged-in user in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Update User Endpoint
 *
 * This endpoint allows updating the user information for a specific user in the StudioCMS dashboard.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const usersPost = HttpApiEndpoint.post('updateUser', '/users', {
	payload: UsersPostPayload,
	success: successResponseSchema,
	error: Schema.Union([
		DashboardAPIError.annotate({
			httpApiStatus: 403,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 404,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Update User')
	.annotate(Summary, 'Update the user information for a specific user')
	.annotate(
		Description,
		'Updates the user information for a specific user in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Delete User Endpoint
 *
 * This endpoint allows deleting a specific user from the StudioCMS dashboard.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const usersDelete = HttpApiEndpoint.delete('deleteUser', '/users', {
	payload: UsersDeletePayload,
	success: successResponseSchema,
	error: Schema.Union([
		DashboardAPIError.annotate({
			httpApiStatus: 400,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 403,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 404,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Delete User')
	.annotate(Summary, 'Delete a specific user from the StudioCMS dashboard')
	.annotate(
		Description,
		'Deletes a specific user from the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);
