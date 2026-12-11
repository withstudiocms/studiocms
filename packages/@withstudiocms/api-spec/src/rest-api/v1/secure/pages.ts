import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import * as Schema from 'effect/Schema';
import { RestAPIAuthorization } from '../../../middleware';
import { RestAPIError } from '../../errors';
import {
	DiffTrackingReturn,
	PublicV1GetPagesSelect,
	RestPageJsonData,
	SecureV1GetPagesSearchParams,
	SuccessResponse,
} from '../../schemas';

/**
 * GET /pages
 * Retrieves a list of pages.
 */
export const PagesIndexGet = HttpApiEndpoint.get('getPages', '/pages', {
	query: SecureV1GetPagesSearchParams,
	success: Schema.Array(PublicV1GetPagesSelect),
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Get Pages')
	.annotate(Summary, 'Retrieve Pages')
	.annotate(
		Description,
		'Retrieves a list of pages, with optional filtering by title, slug, category ID, folder ID, draft status, and published status.'
	)
	.middleware(RestAPIAuthorization);

/**
 * POST /pages
 * Creates a new page.
 */
export const PagesIndexPost = HttpApiEndpoint.post('createPage', '/pages', {
	payload: RestPageJsonData,
	success: SuccessResponse,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 400,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Create Page')
	.annotate(Summary, 'Create Page')
	.annotate(Description, 'Creates a new page.')
	.middleware(RestAPIAuthorization);

/**
 * GET /pages/{id}
 * Retrieves a page by its ID.
 */
export const PagesByIdGet = HttpApiEndpoint.get('getPage', '/pages/:id', {
	params: {
		id: Schema.String,
	},
	success: PublicV1GetPagesSelect,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Get Page by ID')
	.annotate(Summary, 'Retrieve Page by ID')
	.annotate(Description, 'Retrieves a page by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * PATCH /pages/{id}
 * Updates a page by its ID.
 */
export const PagesByIdPatch = HttpApiEndpoint.patch('updatePage', '/pages/:id', {
	params: {
		id: Schema.String,
	},
	success: SuccessResponse,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 400,
		}),
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
	payload: RestPageJsonData,
})
	.annotate(Title, 'Update Page by ID')
	.annotate(Summary, 'Update Page by ID')
	.annotate(Description, 'Updates a page by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * DELETE /pages/{id}
 * Deletes a page by its ID.
 */
export const PagesByIdDelete = HttpApiEndpoint.delete('deletePage', '/pages/:id', {
	params: {
		id: Schema.String,
	},
	success: SuccessResponse,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
	payload: Schema.Struct({ slug: Schema.String }),
})
	.annotate(Title, 'Delete Page by ID')
	.annotate(Summary, 'Delete Page by ID')
	.annotate(Description, 'Deletes a page by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * GET /pages/{id}/history
 * Retrieves the history of a page by its ID.
 */
export const PagesByIdHistoryGet = HttpApiEndpoint.get('getPageHistory', '/pages/:id/history', {
	params: {
		id: Schema.String,
	},
	query: Schema.Struct({
		limit: Schema.optional(Schema.NumberFromString),
	}),
	success: Schema.Array(DiffTrackingReturn),
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Get Page History by ID')
	.annotate(Summary, 'Retrieve Page History by ID')
	.annotate(Description, 'Retrieves the history of a page by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * GET /pages/{id}/history/{diffId}
 * Retrieves a specific history entry of a page by its Diff ID.
 */
export const PagesByIdHistoryByDiffIdGet = HttpApiEndpoint.get(
	'getPageHistoryEntry',
	'/pages/:id/history/:diffId',
	{
		params: {
			id: Schema.String,
			diffId: Schema.String,
		},
		success: DiffTrackingReturn,
		error: Schema.Union([
			RestAPIError.annotate({
				httpApiStatus: 404,
			}),
			RestAPIError.annotate({
				httpApiStatus: 500,
			}),
			Unauthorized.annotate({ httpApiStatus: 401 }),
		]),
	}
)
	.annotate(Title, 'Get Page History Entry by Diff ID')
	.annotate(Summary, 'Retrieve Page History Entry by Diff ID')
	.annotate(Description, 'Retrieves a specific history entry of a page by its Diff ID.')
	.middleware(RestAPIAuthorization);
