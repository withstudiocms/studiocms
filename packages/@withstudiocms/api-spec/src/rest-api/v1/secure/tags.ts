import { Struct } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import * as Schema from 'effect/Schema';
import { RestAPIAuthorization } from '../../../middleware';
import { StudioCMSPageDataTags } from '../../../tables';
import { RestAPIError } from '../../errors';
import {
	DeletionSuccess,
	PartialTags,
	PublicV1TagsGetSearchParams,
	PublicV1TagsSelect,
} from '../../schemas';

/**
 * GET /tags
 * Retrieves a list of tags.
 */
export const TagsIndexGet = HttpApiEndpoint.get('getTags', '/tags', {
	query: PublicV1TagsGetSearchParams,
	success: Schema.Array(PublicV1TagsSelect),
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Get Tags')
	.annotate(Summary, 'Retrieve Tags')
	.annotate(Description, 'Retrieves a list of tags, with optional filtering by name and parent ID.')
	.middleware(RestAPIAuthorization);

/**
 * POST /tags
 * Creates a new tag.
 */
export const TagsIndexPost = HttpApiEndpoint.post('createTag', '/tags', {
	success: PublicV1TagsSelect,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
	payload: StudioCMSPageDataTags.Insert.mapFields(Struct.omit(['id'])),
})
	.annotate(Title, 'Create Tag')
	.annotate(Summary, 'Create Tag')
	.annotate(Description, 'Creates a new tag.')
	.middleware(RestAPIAuthorization);

/**
 * GET /tags/{id}
 * Retrieves a tag by its ID.
 */
export const TagsByIdGet = HttpApiEndpoint.get('getTag', '/tags/:id', {
	params: {
		id: Schema.NumberFromString,
	},
	success: PublicV1TagsSelect,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Get Tag by ID')
	.annotate(Summary, 'Retrieve Tag by ID')
	.annotate(Description, 'Retrieves a tag by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * PATCH /tags/{id}
 * Updates a tag by its ID.
 */
export const TagsByIdPatch = HttpApiEndpoint.patch('updateTag', '/tags/:id', {
	params: {
		id: Schema.NumberFromString,
	},
	success: PublicV1TagsSelect,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 400,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
	payload: PartialTags,
})
	.annotate(Title, 'Update Tag by ID')
	.annotate(Summary, 'Update Tag by ID')
	.annotate(Description, 'Updates a tag by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * DELETE /tags/{id}
 * Deletes a tag by its ID.
 */
export const TagsByIdDelete = HttpApiEndpoint.delete('deleteTag', '/tags/:id', {
	params: {
		id: Schema.NumberFromString,
	},
	success: DeletionSuccess,
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Delete Tag by ID')
	.annotate(Summary, 'Delete Tag by ID')
	.annotate(Description, 'Deletes a tag by its ID.')
	.middleware(RestAPIAuthorization);
