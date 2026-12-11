import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { DashboardAPIError } from '../errors';
import { PluginSettingsPayload, successResponseSchema } from '../schemas';

/**
 * Save Plugin Settings Endpoint
 *
 * This endpoint allows saving the settings for a specific plugin in the StudioCMS dashboard.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const pluginsSettingsPost = HttpApiEndpoint.post('savePluginSettings', '/plugins/:plugin', {
	params: {
		plugin: Schema.String,
	},
	payload: PluginSettingsPayload,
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
	.annotate(Title, 'Save Plugin Settings')
	.annotate(Summary, 'Save settings for a specific plugin')
	.annotate(
		Description,
		'Saves the settings for a specific plugin in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance with appropriate permissions.'
	)
	.middleware(AstroLocalsMiddleware);
