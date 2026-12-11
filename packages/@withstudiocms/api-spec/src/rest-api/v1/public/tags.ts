import { HttpApiEndpoint } from 'effect/http-api';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import * as Schema from 'effect/Schema';
import { RestAPIError } from '../../errors';
import { PublicV1TagsGetSearchParams, PublicV1TagsSelect } from '../../schemas';

/**
 * GET /tags
 * Retrieves a list of tags.
 */
export const TagIndexGet = HttpApiEndpoint.get('getTags', '/tags', {
	query: PublicV1TagsGetSearchParams,
	success: Schema.Array(PublicV1TagsSelect),
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Get Tags')
	.annotate(Summary, 'Retrieve Tags')
	.annotate(
		Description,
		'Retrieves a list of tags, with optional filtering by name and parent ID.'
	);

/**
 * GET /tags/{id}
 * Retrieves a tag by its ID.
 */
export const TagByIdGet = HttpApiEndpoint.get('getTag', '/tags/:id', {
	params: {
		id: Schema.NumberFromString,
	},
	success: PublicV1TagsSelect,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Get Tag by ID')
	.annotate(Summary, 'Retrieve Tag by ID')
	.annotate(Description, 'Retrieves a tag by its ID.');
