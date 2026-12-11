import { Struct } from 'effect';
import * as Schema from 'effect/Schema';
import { CombinedUserDataSchema } from '../rest-api/schemas';

/**
 * Standard error response schema for the StudioCMS APIs.
 *
 * @remarks
 * This schema defines the structure of error responses returned by the API.
 * It includes a single property:
 * - `error`: A string message describing the error.
 */
export const errorResponseSchema = Schema.Struct({
	error: Schema.String,
});

/**
 * Request payload schema for the full changelog endpoint.
 *
 * @remarks
 * This schema defines the structure of the request payload for the full changelog endpoint.
 * It includes a single property:
 * - `currentURLOrigin`: A string representing the current URL origin.
 */
export const FullChangelogPayloadSchema = Schema.Struct({
	currentURLOrigin: Schema.String,
}).annotate({
	title: 'Full Changelog Request Payload',
	description: 'The payload for requesting the full changelog, containing the current URL origin.',
});

/**
 * Response schema for the full changelog endpoint.
 *
 * @remarks
 * This schema defines the structure of the response returned by the full changelog endpoint.
 * It includes two properties:
 * - `success`: A boolean indicating whether the request was successful.
 * - `changelog`: A string containing the full changelog information.
 */
export const FullChangelogResponseSchema = Schema.Struct({
	success: Schema.Boolean,
	changelog: Schema.String,
}).annotate({
	title: 'FullChangelogResponse',
	description: 'Response schema for the full changelog endpoint.',
});

/**
 * Response schema for the update latest version cache endpoint.
 *
 * @remarks
 * This schema defines the structure of the response returned by the update latest version cache endpoint.
 * It includes two properties:
 * - `success`: A boolean indicating whether the request was successful.
 * - `latestVersion`: An object containing the latest version information.
 */
export const UpdateLatestVersionCacheResponseSchema = Schema.Struct({
	success: Schema.Boolean,
	latestVersion: Schema.Struct({
		version: Schema.String,
		lastCacheUpdate: Schema.Date,
	}),
}).annotate({
	title: 'UpdateLatestVersionCacheResponse',
	description: 'Response schema for the update latest version cache endpoint.',
});

/**
 * Request payload schema for the render Markdown endpoint.
 *
 * @remarks
 * This schema defines the structure of the request payload for the render Markdown endpoint.
 * It includes a single optional property:
 * - `content`: The Markdown content to be rendered.
 */
export const RenderMarkdownPayloadSchema = Schema.Struct({
	content: Schema.optional(Schema.String).annotate({
		description:
			'The Markdown content to be rendered. This can also be provided as a URL parameter.',
	}),
}).annotate({
	title: 'Render Markdown Request Payload',
	description:
		'The payload for the render Markdown endpoint, containing the Markdown content to be rendered. This can also be provided as a URL parameter.',
});

/**
 * URL parameters schema for the render Markdown endpoint.
 *
 * @remarks
 * This schema defines the structure of the URL parameters accepted by the render Markdown endpoint.
 * It includes two optional properties:
 * - `content`: The Markdown content to be rendered.
 * - `preload-content`: Optional preloaded Markdown content for rendering.
 */
export const RenderMarkdownParamsSchema = Schema.Struct({
	content: Schema.optional(Schema.String).annotate({
		description:
			'The Markdown content to be rendered. This can also be provided in the request payload.',
	}),
	'preload-content': Schema.optional(Schema.String).annotate({
		description:
			'Optional preloaded Markdown content that can be used for rendering. This is useful for cases where the content is too large to be sent as a URL parameter and can be included in the request payload instead.',
	}),
}).annotate({
	title: 'Render Markdown URL Parameters',
	description:
		'The URL parameters for the render Markdown endpoint, including the Markdown content to be rendered and optional preloaded content.',
});

/**
 * Response schema for the render Markdown endpoint.
 *
 * @remarks
 * This schema defines the structure of the response returned by the render Markdown endpoint.
 * It includes a single property:
 * - `html`: A string containing the rendered HTML content.
 */
export const RenderMarkdownResponseSchema = Schema.Struct({
	html: Schema.String.annotate({
		description: 'The rendered HTML content resulting from the Markdown input.',
	}),
}).annotate({
	title: 'Render Markdown Response',
	description:
		'The response schema for the render Markdown endpoint, containing the rendered HTML.',
	example: {
		html: '<p>This is the rendered HTML content.</p>',
	},
});

/**
 * Response schema for the user list items endpoint.
 *
 * @remarks
 * This schema defines the structure of the response returned by the user list items endpoint.
 * It includes a single property:
 * - `html`: A string containing the rendered HTML for the user list items.
 */
export const UserListItemsResponseSchema = Schema.Struct({
	html: Schema.String.annotate({
		description: 'The rendered HTML content for the user list items.',
	}),
}).annotate({
	title: 'User List Items Response',
	description:
		'The response schema for the user list items endpoint, containing the rendered HTML for the user list items.',
	example: {
		html: '<div class="user-list-item">John Doe</div>',
	},
});

/**
 * Payload schema for the user list items endpoint.
 *
 * @remarks
 * This schema defines the structure of the request payload for the user list items endpoint.
 * It includes an array of user data objects and an optional search query string.
 */
export const UserListItemsPayloadSchema = Schema.Struct({
	users: Schema.Array(
		CombinedUserDataSchema.mapFields(
			Struct.pick(['id', 'name', 'email', 'avatar', 'username', 'permissionsData'])
		)
	).annotate({
		description: 'An array of user data objects to be rendered as list items.',
	}),
	searchQuery: Schema.optional(Schema.String).annotate({
		description:
			'An optional search query string that can be used to filter the user list items based on the search term.',
		example: 'john',
	}),
}).annotate({
	title: 'User List Items Request Payload',
	description:
		'The payload for requesting user list items, containing an array of user data objects and an optional search query.',
});
