import { Schema } from 'effect';
import { HttpApiEndpoint } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { DashboardAPIError } from '../errors';
import {
	CreateFolderPayload,
	CreatePagePayload,
	contentDiffPostPayload,
	DeleteFolderPayload,
	DeletePagePayload,
	successResponseSchema,
	UpdateFolderPayload,
	UpdatePagePayload,
} from '../schemas';

/**
 * Endpoint to create a new content page in the StudioCMS dashboard.
 */
export const contentPagePost = HttpApiEndpoint.post('createPage', '/content/page', {
	payload: CreatePagePayload,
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
	.annotate(Title, 'Create new Page')
	.annotate(Summary, 'Create a new content page in the dashboard')
	.annotate(
		Description,
		'Creates a new content page with the provided details in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Endpoint to update an existing content page in the StudioCMS dashboard.
 */
export const contentPagePatch = HttpApiEndpoint.patch('updatePage', '/content/page', {
	payload: UpdatePagePayload,
	success: successResponseSchema,
	error: Schema.Union([
		DashboardAPIError.annotate({
			httpApiStatus: 400,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 403,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 404,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Update existing Page')
	.annotate(Summary, 'Update an existing content page in the dashboard')
	.annotate(
		Description,
		'Updates an existing content page with the provided details in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Endpoint to delete an existing content page in the StudioCMS dashboard.
 */
export const contentPageDelete = HttpApiEndpoint.delete('deletePage', '/content/page', {
	payload: DeletePagePayload,
	success: successResponseSchema,
	error: Schema.Union([
		DashboardAPIError.annotate({
			httpApiStatus: 400,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 403,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 404,
		}),
		DashboardAPIError.annotate({
			httpApiStatus: 500,
		}),
		Unauthorized.annotate({ httpApiStatus: 401 }),
	]),
})
	.annotate(Title, 'Delete existing Page')
	.annotate(Summary, 'Delete an existing content page in the dashboard')
	.annotate(
		Description,
		'Deletes an existing content page in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Endpoint to create a new folder in the StudioCMS dashboard.
 */
export const contentFolderPost = HttpApiEndpoint.post('createFolder', '/content/folder', {
	payload: CreateFolderPayload,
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
	.annotate(Title, 'Create new Folder')
	.annotate(Summary, 'Create a new folder in the dashboard')
	.annotate(
		Description,
		'Creates a new folder with the provided details in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Endpoint to update an existing folder in the StudioCMS dashboard.
 */
export const contentFolderPatch = HttpApiEndpoint.patch('updateFolder', '/content/folder', {
	payload: UpdateFolderPayload,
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
	.annotate(Title, 'Update existing Folder')
	.annotate(Summary, 'Update an existing folder in the dashboard')
	.annotate(
		Description,
		'Updates an existing folder with the provided details in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Endpoint to delete an existing folder in the StudioCMS dashboard.
 */
export const contentFolderDelete = HttpApiEndpoint.delete('deleteFolder', '/content/folder', {
	payload: DeleteFolderPayload,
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
	.annotate(Title, 'Delete existing Folder')
	.annotate(Summary, 'Delete an existing folder in the dashboard')
	.annotate(
		Description,
		'Deletes an existing folder in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);

/**
 * Endpoint to revert content to a previous diff state in the StudioCMS dashboard.
 */
export const contentDiffPost = HttpApiEndpoint.post('revertToDiff', '/content/diff', {
	payload: contentDiffPostPayload,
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
	.annotate(Title, 'Revert to Content Diff')
	.annotate(Summary, 'Revert content to a previous diff state')
	.annotate(
		Description,
		'Reverts content to a previous diff state in the StudioCMS dashboard.\n\n> [!note]\n> This endpoint verifies User authentication using [Astro Locals Context](https://docs.astro.build/en/guides/middleware/#storing-data-in-contextlocals) and requires users to be logged into the current StudioCMS instance.'
	)
	.middleware(AstroLocalsMiddleware);
