import { HttpApiEndpoint } from 'effect/http-api';
import { Description, Summary, Title } from 'effect/http-api/OpenApi';
import { AstroLocalsMiddleware } from '../../middleware';
import { SDKAPIError } from '../errors';
import {
	FullChangelogPayloadSchema,
	FullChangelogResponseSchema,
	RenderMarkdownParamsSchema,
	RenderMarkdownPayloadSchema,
	RenderMarkdownResponseSchema,
	UpdateLatestVersionCacheResponseSchema,
	UserListItemsPayloadSchema,
	UserListItemsResponseSchema,
} from '../schemas';

/**
 * HTTP API endpoint for retrieving the full changelog.
 *
 * @remarks
 * This endpoint provides access to the complete changelog for the StudioCMS SDK in JSON format.
 * It is a POST endpoint that returns the changelog data along with a success status indicator.
 *
 * @endpoint POST /full-changelog
 * @title Get Full Changelog
 * @summary Retrieve the full changelog in JSON format.
 *
 * @returns A response object containing:
 * - `success` - A boolean indicating if the request was successful
 * - `changelog` - A string containing the changelog data
 *
 * @throws {SDKAPIError} Returns a 500 status code on server error
 */
export const fullChangelogPost = HttpApiEndpoint.post('fullChangelog', '/full-changelog', {
	payload: FullChangelogPayloadSchema,
	success: FullChangelogResponseSchema,
	error: SDKAPIError.annotate({
		httpApiStatus: 500,
	}),
})
	.annotate(Title, 'Get Full Changelog')
	.annotate(Summary, 'Retrieve the full changelog in JSON format.')
	.annotate(Description, 'Retrieves the complete changelog for the StudioCMS SDK in JSON format.');

/**
 * HTTP API endpoint for updating the latest version cache.
 *
 * @remarks
 * This endpoint triggers an update of the latest version cache for the StudioCMS SDK.
 * It is a GET endpoint that returns a success status and the latest version information.
 *
 * @endpoint GET /update-latest-version-cache
 * @title Update Latest Version Cache
 * @summary Update the latest version cache.
 *
 * @returns A response object containing:
 * - `success` - A boolean indicating if the update was successful
 * - `latestVersion` - An object containing the latest version string and last cache update date
 *
 * @throws {SDKAPIError} Returns a 500 status code on server error
 */
export const updateLatestVersionCacheGet = HttpApiEndpoint.get(
	'updateLatestVersionCache',
	'/update-latest-version-cache',
	{
		success: UpdateLatestVersionCacheResponseSchema,
		error: SDKAPIError.annotate({
			httpApiStatus: 500,
		}),
	}
)
	.middleware(AstroLocalsMiddleware)
	.annotate(Title, 'Update Latest Version Cache')
	.annotate(Summary, 'Update the latest version cache.')
	.annotate(Description, 'Triggers an update of the latest version cache for the StudioCMS SDK.');

/**
 * HTTP API endpoint for rendering Markdown to HTML.
 *
 * @endpoint POST /render
 * @title Render Markdown
 * @summary Render Markdown to HTML.
 *
 * @returns A response object containing:
 * - `html` - A string containing the rendered HTML
 *
 * @throws {SDKAPIError} Returns a 500 status code on server error
 */
export const renderMarkdown = HttpApiEndpoint.post('renderMarkdown', '/render', {
	success: RenderMarkdownResponseSchema,
	error: SDKAPIError.annotate({
		httpApiStatus: 500,
	}),
	payload: RenderMarkdownPayloadSchema,
	params: RenderMarkdownParamsSchema,
})
	.middleware(AstroLocalsMiddleware)
	.annotate(Title, 'Render Markdown')
	.annotate(Summary, 'Render Markdown to HTML.')
	.annotate(Description, 'Renders the provided Markdown content to HTML format.');

/**
 * HTTP API endpoint for retrieving user list items for the SDK.
 */
export const userListItems = HttpApiEndpoint.post('userListItems', '/user-list-items', {
	success: UserListItemsResponseSchema,
	error: SDKAPIError.annotate({
		httpApiStatus: 500,
	}),
	payload: UserListItemsPayloadSchema,
})
	.middleware(AstroLocalsMiddleware)
	.annotate(Title, 'Get User List Items')
	.annotate(Summary, 'Retrieve a list of user items for the SDK.')
	.annotate(Description, 'Retrieves a list of user items that can be used in the SDK.');
