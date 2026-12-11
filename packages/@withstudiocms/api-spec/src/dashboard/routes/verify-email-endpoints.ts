import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { DashboardAPIError } from '../errors';
import { ResendVerifyEmailPayload, successResponseSchema } from '../schemas';

/**
 * Resend Verify Email Endpoint
 *
 * This endpoint allows resending the verification email to the user.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const resendVerifyEmailPost = HttpApiEndpoint.post(
	'resendVerifyEmail',
	'/resend-verify-email',
	{
		payload: ResendVerifyEmailPayload,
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
	.annotate(Title, 'Resend Verify Email')
	.annotate(Summary, 'Resend the verification email to the user')
	.annotate(
		Description,
		'Resends the verification email to the user.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Verify Email Endpoint
 *
 * This endpoint allows verifying the user email using the provided token.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const verifyEmailGet = HttpApiEndpoint.get('verifyEmail', '/verify-email', {
	params: {
		token: Schema.String,
		userId: Schema.String,
	},
	success: Schema.Null.annotate({
		httpApiStatus: 302,
		Description: 'Redirect... (Location header set to URL)',
	}),
	error: Schema.Union([
		DashboardAPIError.annotate({
			httpApiStatus: 400,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
		DashboardAPIError.annotate({
			httpApiStatus: 403,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Verify Email')
	.annotate(Summary, 'Verify the user email using the provided token')
	.annotate(
		Description,
		'Verifies the user email using the provided token.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);
