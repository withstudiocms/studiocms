import { HttpApiEndpoint } from 'effect/http-api';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import * as Schema from 'effect/Schema';
import { RestAPIError } from '../../errors';
import { PublicV1CategoryGetSearchParams, PublicV1CategorySelect } from '../../schemas';

/**
 * GET /categories
 * Retrieves a list of categories.
 */
export const CategoryIndexGet = HttpApiEndpoint.get('getCategories', '/categories', {
	query: PublicV1CategoryGetSearchParams,
	success: Schema.Array(PublicV1CategorySelect),
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Get Categories')
	.annotate(Summary, 'Retrieve Categories')
	.annotate(
		Description,
		'Retrieves a list of categories, with optional filtering by name and parent ID.'
	);

/**
 * GET /categories/{id}
 * Retrieves a category by its ID.
 */
export const CategoryByIdGet = HttpApiEndpoint.get('getCategory', '/categories/:id', {
	success: PublicV1CategorySelect,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
	params: {
		id: Schema.NumberFromString,
	},
})
	.annotate(Title, 'Get Category by ID')
	.annotate(Summary, 'Retrieve Category by ID')
	.annotate(Description, 'Retrieves a category by its ID.');
