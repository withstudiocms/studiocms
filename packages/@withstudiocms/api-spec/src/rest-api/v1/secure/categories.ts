import { Struct } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import * as Schema from 'effect/Schema';
import { RestAPIAuthorization } from '../../../middleware';
import { StudioCMSPageDataCategories } from '../../../tables';
import { RestAPIError } from '../../errors';
import {
	DeletionSuccess,
	PartialCategories,
	PublicV1CategoryGetSearchParams,
	PublicV1CategorySelect,
} from '../../schemas';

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
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Get Categories')
	.annotate(Summary, 'Retrieve Categories')
	.annotate(
		Description,
		'Retrieves a list of categories, with optional filtering by name and parent ID.'
	)
	.middleware(RestAPIAuthorization);

/**
 * POST /categories
 * Creates a new category.
 */
export const CategoryIndexPost = HttpApiEndpoint.post('createCategory', '/categories', {
	payload: StudioCMSPageDataCategories.Insert.mapFields(Struct.omit(['id'])),
	success: PublicV1CategorySelect,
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
	.annotate(Title, 'Create Category')
	.annotate(Summary, 'Create Category')
	.annotate(Description, 'Creates a new category.')
	.middleware(RestAPIAuthorization);

/**
 * GET /categories/{id}
 * Retrieves a category by its ID.
 */
export const CategoryByIdGet = HttpApiEndpoint.get('getCategory', '/categories/:id', {
	params: {
		id: Schema.NumberFromString,
	},
	success: PublicV1CategorySelect,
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
	.annotate(Title, 'Get Category by ID')
	.annotate(Summary, 'Retrieve Category by ID')
	.annotate(Description, 'Retrieves a category by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * PATCH /categories/{id}
 * Updates a category by its ID.
 */
export const CategoryByIdPatch = HttpApiEndpoint.patch('updateCategory', '/categories/:id', {
	params: {
		id: Schema.NumberFromString,
	},
	success: PublicV1CategorySelect,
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
	payload: PartialCategories,
})
	.annotate(Title, 'Update Category by ID')
	.annotate(Summary, 'Update Category by ID')
	.annotate(Description, 'Updates a category by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * DELETE /categories/{id}
 * Deletes a category by its ID.
 */
export const CategoryByIdDelete = HttpApiEndpoint.delete('deleteCategory', '/categories/:id', {
	params: {
		id: Schema.NumberFromString,
	},
	success: DeletionSuccess,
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
	.annotate(Title, 'Delete Category by ID')
	.annotate(Summary, 'Delete Category by ID')
	.annotate(Description, 'Deletes a category by its ID.')
	.middleware(RestAPIAuthorization);
