import { SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSSDKApiSpec } from '@withstudiocms/api-spec';
import { SDKAPIError } from '@withstudiocms/api-spec/sdk';
import type { UserListItemsPayloadSchema } from '@withstudiocms/api-spec/sdk/schemas';
import { simpleMdProcessor } from '@withstudiocms/internal_helpers/markdown';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import { Effect, Layer } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
// biome-ignore lint/suspicious/noTsIgnore: Typechecker override for Astro component imports
// @ts-ignore - This is an Astro component, so we ignore TypeScript errors for this import
import UserListItems from '../../../components/dashboard/user-mgmt/UserListItems.astro';
import { renderAstroComponent } from '../_utils/astro-container';
import { processChangelog } from '../_utils/changelog';

/**
 * Utility function to catch errors in the Effect chain and convert them into SDKAPIError instances with a provided message.
 */
const catchError = (message: string) =>
	Effect.catch((error: Error) => new SDKAPIError({ error: error.message || message }));

/**
 * Utility function to create a response object for the changelog endpoint.
 */
const makeChangelogResponse = Effect.fn((changelog: string) =>
	Effect.succeed({ success: true, changelog })
);

/**
 * Utility function to create a response object for the latest version cache update endpoint.
 */
const makeVersionResponse = Effect.fn((latestVersion: { version: string; lastCacheUpdate: Date }) =>
	Effect.succeed({
		success: true,
		latestVersion,
	})
);

/**
 * Utility function to extract content from the request parameters and payload.
 */
const extractContent = ({
	query,
	payload,
}: {
	query: {
		readonly content?: string | undefined;
		readonly 'preload-content'?: string | undefined;
	};
	payload: {
		readonly content?: string | undefined;
	};
}) =>
	Effect.try({
		try: () => {
			if (payload.content) {
				return payload.content;
			}
			if (query.content && query.content !== 'null') {
				return query.content;
			}
			if (query['preload-content'] && query['preload-content'] !== 'null') {
				return query['preload-content'];
			}
			return 'No content provided';
		},
		catch: () => new SDKAPIError({ error: 'Failed to extract content' }),
	});

/**
 * Utility function to process markdown content into HTML.
 */
const processMarkdown = Effect.fn((content: string) => Effect.succeed(simpleMdProcessor(content)));

/**
 * Utility function to create a response object for the rendered markdown HTML.
 */
const makeMarkdownResponse = Effect.fn((html: string) => Effect.succeed({ html }));

/**
 * Utility function to render user list items using the provided payload.
 */
const renderUserListItems = Effect.fn(
	({ payload }: { payload: typeof UserListItemsPayloadSchema.Type }) =>
		renderAstroComponent(UserListItems, {
			props: payload,
		})
);

/**
 * Utility function to create a response object for the rendered user list items HTML.
 */
const makeUserListItemsResponse = Effect.fn((html: string) => Effect.succeed({ html }));

/**
 * SDK API handler group for the 'sdk' namespace.
 */
const sdkApiHandler = HttpApiBuilder.group(StudioCMSSDKApiSpec, 'sdk', (handlers) =>
	handlers
		.handle('fullChangelog', () =>
			processChangelog.pipe(
				Effect.flatMap(({ runPipeline }) => runPipeline()),
				Effect.flatMap(makeChangelogResponse),
				catchError('Failed to generate changelog')
			)
		)
		.handle('updateLatestVersionCache', () =>
			StudioCMSSDK.pipe(
				Effect.flatMap(({ UPDATE }) => UPDATE.latestVersion()),
				Effect.flatMap(makeVersionResponse),
				Effect.provide(SDKCoreLayer),
				catchError('Failed to update latest version cache')
			)
		)
);

/**
 * SDK API handler group for the 'utils' namespace.
 */
const sdkUtilsHandler = HttpApiBuilder.group(StudioCMSSDKApiSpec, 'utils', (handlers) =>
	handlers
		.handle('renderMarkdown', (params) =>
			extractContent(params).pipe(
				Effect.flatMap(processMarkdown),
				Effect.flatMap(makeMarkdownResponse)
			)
		)
		.handle('userListItems', (params) =>
			renderUserListItems(params).pipe(Effect.flatMap(makeUserListItemsResponse))
		)
);

/**
 * Merged SDK API handlers for both 'sdk' and 'utils' namespaces.
 */
const sdkHandlersDeps = Layer.merge(sdkApiHandler, sdkUtilsHandler);

/**
 * Provides the SDK handlers layer.
 */
export const sdkHandlers = HttpApiBuilder.layer(StudioCMSSDKApiSpec).pipe(
	Layer.provide(sdkHandlersDeps)
);
