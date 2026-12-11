import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { DashboardAPIError } from '../errors';
import {
	successResponseSchema,
	TaxonomyDeletePayload,
	TaxonomyPostPayload,
	TaxonomySearchResponse,
} from '../schemas';

/**
 * Taxonomy Management Endpoint
 *
 * This endpoint allows for the management of taxonomy (tags and categories) within the StudioCMS dashboard.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const taxonomyPost = HttpApiEndpoint.post('taxonomy', '/taxonomy', {
	payload: TaxonomyPostPayload,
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
	.annotate(Title, 'Taxonomy Endpoint')
	.annotate(Summary, 'Endpoint for managing taxonomy in StudioCMS')
	.annotate(
		Description,
		'This endpoint allows for the management of taxonomy within the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Delete Taxonomy Entry Endpoint
 *
 * This endpoint allows for the deletion of a taxonomy entry (tag or category) within the StudioCMS dashboard.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const taxonomyDelete = HttpApiEndpoint.delete('taxonomyDelete', '/taxonomy', {
	payload: TaxonomyDeletePayload,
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
	.annotate(Title, 'Delete Taxonomy Entry')
	.annotate(Summary, 'Delete a taxonomy entry (tag or category) in StudioCMS')
	.annotate(
		Description,
		'This endpoint allows for the deletion of a taxonomy entry (tag or category) within the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Taxonomy Search Endpoint
 *
 * This endpoint allows for searching taxonomy entries (tags or categories) within the StudioCMS dashboard.
 *
 * @remarks
 * - This endpoint requires user authentication via Astro Locals Context.
 * - Users must be logged into the current StudioCMS instance with appropriate permissions to use this endpoint.
 */
export const taxonomySearchGet = HttpApiEndpoint.get('taxonomySearch', '/taxonomy-search', {
	success: TaxonomySearchResponse,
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
	.annotate(Title, 'Search Taxonomy Entries')
	.annotate(Summary, 'Search for taxonomy entries (tags or categories) in StudioCMS')
	.annotate(
		Description,
		'This endpoint allows for searching taxonomy entries (tags or categories) within the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in/contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);
