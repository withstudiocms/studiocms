import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { DashboardAPIError } from '../errors';
import {
	AdminDeleteApiTokenPayload,
	CreateApiTokenPayload,
	CreateApiTokenResponse,
	DeleteApiTokenPayload,
	successResponseSchema,
} from '../schemas';

/**
 * Create API Token Endpoint
 *
 * This endpoint allows creating a new API token for accessing the StudioCMS Dashboard API.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const apiTokensPost = HttpApiEndpoint.post('createApiToken', '/api-tokens', {
	payload: CreateApiTokenPayload,
	success: CreateApiTokenResponse,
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
	.annotate(Title, 'Create API Token')
	.annotate(Summary, 'Create a new API token for accessing the StudioCMS Dashboard API')
	.annotate(
		Description,
		'Creates a new API token that can be used to access the StudioCMS Dashboard API.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance with appropriate permissions.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Revoke API Token Endpoint
 *
 * This endpoint allows revoking an existing API token for the StudioCMS Dashboard API.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const apiTokensDelete = HttpApiEndpoint.delete('revokeApiToken', '/api-tokens', {
	payload: DeleteApiTokenPayload,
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
	.annotate(Title, 'Revoke API Token')
	.annotate(Summary, 'Revoke an existing API token for the StudioCMS Dashboard API')
	.annotate(
		Description,
		'Revokes an existing API token that was used to access the StudioCMS Dashboard API.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance with appropriate permissions.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Admin Revoke User API Token Endpoint
 *
 * This endpoint allows Admin users to revoke any user's API token for the StudioCMS Dashboard API.
 */
export const adminApiTokensDelete = HttpApiEndpoint.delete(
	'adminRevokeUserApiToken',
	'/api-tokens/admin',
	{
		payload: AdminDeleteApiTokenPayload,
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
	.annotate(Title, 'Admin Revoke User API Token')
	.annotate(
		Summary,
		"Admin level endpoint to revoke any user's API token for the StudioCMS Dashboard API"
	)
	.annotate(
		Description,
		"Admin level endpoint that allows revoking any user's API token for the StudioCMS Dashboard API. This endpoint requires additional permission checks to ensure only Admin users can revoke tokens that they do not own.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance with Admin level permissions."
	)
	.middleware(AstroLocalsMiddleware);
