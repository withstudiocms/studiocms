import { Struct } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import * as Schema from 'effect/Schema';
import { RestAPIAuthorization } from '../../../middleware';
import { StudioCMSPageFolderStructure } from '../../../tables';
import { RestAPIError } from '../../errors';
import {
	DeletionSuccess,
	FolderBase,
	PublicV1FolderGetSearchParams,
	PublicV1FolderSelect,
	successResponseSchema,
} from '../../schemas';

/**
 * GET /folders
 * Retrieves a list of folders.
 */
export const FolderIndexGet = HttpApiEndpoint.get('getFolders', '/folders', {
	query: PublicV1FolderGetSearchParams,
	success: Schema.Array(PublicV1FolderSelect),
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
	.annotate(Title, 'Get Folders')
	.annotate(Summary, 'Retrieve Folders')
	.annotate(
		Description,
		'Retrieves a list of folders, with optional filtering by name and parent ID.'
	)
	.middleware(RestAPIAuthorization);

/**
 * POST /folders
 * Creates a new folder.
 */
export const FolderIndexPost = HttpApiEndpoint.post('createFolder', '/folders', {
	payload: StudioCMSPageFolderStructure.Insert.mapFields(Struct.omit(['id'])),
	success: successResponseSchema,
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
	.annotate(Title, 'Create Folder')
	.annotate(Summary, 'Create Folder')
	.annotate(Description, 'Creates a new folder.')
	.middleware(RestAPIAuthorization);

/**
 * GET /folders/{id}
 * Retrieves a folder by its ID.
 */
export const FolderByIdGet = HttpApiEndpoint.get('getFolder', '/folders/:id', {
	params: {
		id: Schema.String,
	},
	success: PublicV1FolderSelect,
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
	.annotate(Title, 'Get Folder by ID')
	.annotate(Summary, 'Retrieve Folder by ID')
	.annotate(Description, 'Retrieves a folder by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * PATCH /folders/{id}
 * Updates a folder by its ID.
 */
export const FolderByIdPatch = HttpApiEndpoint.patch('updateFolder', '/folders/:id', {
	params: {
		id: Schema.String,
	},
	success: successResponseSchema,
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
	payload: FolderBase,
})
	.annotate(Title, 'Update Folder by ID')
	.annotate(Summary, 'Update Folder by ID')
	.annotate(Description, 'Updates a folder by its ID.')
	.middleware(RestAPIAuthorization);

/**
 * DELETE /folders/{id}
 * Deletes a folder by its ID.
 */
export const FolderByIdDelete = HttpApiEndpoint.delete('deleteFolder', '/folders/:id', {
	params: {
		id: Schema.String,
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
	.annotate(Title, 'Delete Folder by ID')
	.annotate(Summary, 'Delete Folder by ID')
	.annotate(Description, 'Deletes a folder by its ID.')
	.middleware(RestAPIAuthorization);
