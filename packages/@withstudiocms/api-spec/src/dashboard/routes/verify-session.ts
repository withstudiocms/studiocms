import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { DashboardAPIError } from '../errors';
import { verifySessionPayload, verifySessionResponse } from '../schemas';

/**
 * Verify Session Endpoint
 *
 * This endpoint allows verifying the current user session for the StudioCMS dashboard.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const verifySessionPost = HttpApiEndpoint.post('verifySession', '/verify-session', {
	payload: verifySessionPayload,
	success: verifySessionResponse,
	error: Schema.Union([
		Unauthorized.annotate({ httpApiStatus: 401 }),
		DashboardAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Verify Session')
	.annotate(Summary, 'Verify the current user session for the StudioCMS dashboard')
	.annotate(
		Description,
		'Verifies the current user session for the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);
