import { HttpApiEndpoint } from 'effect/http-api';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import * as Schema from 'effect/Schema';
import { RestAPIError } from '../../errors';
import { PublicV1FolderGetSearchParams, PublicV1FolderSelect } from '../../schemas';

/**
 * GET /folders
 * Search parameters for filtering folders.
 */
export const FoldersIndexGet = HttpApiEndpoint.get('getFolders', '/folders', {
	query: PublicV1FolderGetSearchParams,
	success: Schema.Array(PublicV1FolderSelect),
	error: Schema.Union([
		RestAPIError.annotate({
			httpApiStatus: 404,
		}),
		RestAPIError.annotate({
			httpApiStatus: 500,
		}),
	]),
})
	.annotate(Title, 'Get Folders')
	.annotate(Summary, 'Retrieve Folders')
	.annotate(
		Description,
		'Retrieves a list of folders, with optional filtering by name and parent ID.'
	);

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
	]),
})
	.annotate(Title, 'Get Folder by ID')
	.annotate(Summary, 'Retrieve Folder by ID')
	.annotate(Description, 'Retrieves a folder by its ID.');
