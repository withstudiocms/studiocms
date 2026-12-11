import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { DashboardAPIError } from '../errors';
import {
	CreateResetLinkPayload,
	CreateResetLinkSuccessResponse,
	CreateUserInvitePayload,
	CreateUserPayload,
	successResponseSchema,
} from '../schemas';

/**
 * Create Password Reset Link Endpoint
 *
 * This endpoint allows creating a password reset link for a user.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const createResetLinkPost = HttpApiEndpoint.post(
	'createPasswordResetLink',
	'/create-reset-link',
	{
		payload: CreateResetLinkPayload,
		success: CreateResetLinkSuccessResponse,
		error: Schema.Union([
			DashboardAPIError.annotate({
				httpApiStatus: 400,
			}),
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
	.annotate(Title, 'Create Password Reset Link')
	.annotate(Summary, 'Create a password reset link for a user')
	.annotate(
		Description,
		'Creates a password reset link for a user to reset their password.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance with appropriate permissions.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Create User Invite Link Endpoint
 *
 * This endpoint allows creating a user invite link for inviting new users to the StudioCMS instance.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const createUserInvitePost = HttpApiEndpoint.post(
	'createUserInvite',
	'/create-user-invite',
	{
		payload: CreateUserInvitePayload,
		success: successResponseSchema,
		error: Schema.Union([
			DashboardAPIError.annotate({
				httpApiStatus: 400,
			}),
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
	.annotate(Title, 'Create User Invite Link')
	.annotate(Summary, 'Create a user invite link for inviting new users to the StudioCMS instance')
	.annotate(
		Description,
		'Creates a user invite link for inviting new users to the StudioCMS instance.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance with appropriate permissions.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Create User Endpoint
 *
 * This endpoint allows creating a new user in the StudioCMS instance.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const createUserPost = HttpApiEndpoint.post('createUser', '/create-user', {
	payload: CreateUserPayload,
	success: successResponseSchema,
	error: Schema.Union([
		DashboardAPIError.annotate({
			httpApiStatus: 400,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 403,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Create User')
	.annotate(Summary, 'Create a new user in the StudioCMS instance')
	.annotate(
		Description,
		'Creates a new user in the StudioCMS instance.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance with appropriate permissions.'
	)
	.middleware(AstroLocalsMiddleware);
