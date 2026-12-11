import { HttpApiEndpoint } from 'effect/http-api';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import * as Schema from 'effect/Schema';
import { RestAPIError } from '../../errors';
import { PublicV1GetPagesSearchParams, PublicV1GetPagesSelect } from '../../schemas';

/**
 * GET /pages
 * Retrieves a list of pages.
 */
export const PageIndexGet = HttpApiEndpoint.get('getPages', '/pages', {
	query: PublicV1GetPagesSearchParams,
	success: Schema.Array(PublicV1GetPagesSelect),
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Get Pages')
	.annotate(Summary, 'Retrieve Pages')
	.annotate(
		Description,
		'Retrieves a list of pages, with optional filtering by title, slug, author, and parent folder.'
	);

/**
 * GET /pages/{id}
 * Retrieves a page by its ID.
 */
export const PageByIdGet = HttpApiEndpoint.get('getPage', '/pages/:id', {
	params: {
		id: Schema.String,
	},
	success: PublicV1GetPagesSelect,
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
	]),
})
	.annotate(Title, 'Get Page by ID')
	.annotate(Summary, 'Retrieve Page by ID')
	.annotate(Description, 'Retrieves a page by its ID.');
