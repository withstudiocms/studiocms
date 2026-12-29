import APIServiceModule from 'studiocms:storage-manager/module';
import { StudioCMSIntegrationsApiSpec } from '@withstudiocms/api-spec';
import { DbStudioQueryError, IntegrationsAPIError } from '@withstudiocms/api-spec/integrations';
import { AstroAPIContext, CurrentUser } from '@withstudiocms/api-spec/middleware';
import type { APIContext } from 'astro';
import { Effect, Layer } from 'effect';
import type { HttpServerResponse } from 'effect/http';
import type { HttpBodyError } from 'effect/http/HttpBody';
import { HttpApiBuilder } from 'effect/http-api';
import { Unauthorized } from 'effect/http-api/HttpApiError';
import type { StorageAPIEndpointFn } from '#storage-api';
import APICore from '#storage-manager/core/api-core';
import UrlMappingDatabase from '#storage-manager/core/database';
import EffectifyAstroContextDriver from '#storage-manager/core/effectify-astro-context';
import UrlMappingService from '#storage-manager/core/url-mapping';
import { AstroLocalsMiddlewareLive } from '../_middleware';
import { getDriverInstance } from '../_utils/db-studio-driver';
import { demoModeCheck } from '../_utils/demo-mode';

/**
 * Custom error class used for quick escaping from deep error handling in the Effect chain.
 */
export class QuickEscapeError {
	readonly _tag = 'QuickEscapeError';
	constructor(public data: typeof DbStudioQueryError.Type) {}
}

/**
 * Check if the current user has the required permission level.
 * Fails with Unauthorized if the user does not have the required permission.
 */
const currentUserCheck = (
	permissionLevel: 'owner' | 'admin' | 'editor' | 'visitor' | 'unknown'
): Effect.Effect<void, Unauthorized, CurrentUser> =>
	CurrentUser.pipe(
		Effect.flatMap((currentUser) =>
			currentUser.permissionLevel !== permissionLevel
				? Effect.fail(new Unauthorized())
				: Effect.void
		)
	);

/**
 * Handler for database studio queries.
 */
const dbStudioHandler = HttpApiBuilder.group(StudioCMSIntegrationsApiSpec, 'dbStudio', (handlers) =>
	handlers.handle('dbStudioQuery', ({ payload }) =>
		demoModeCheck.pipe(
			Effect.andThen(currentUserCheck('owner')),
			Effect.andThen(getDriverInstance()),
			Effect.catchTag(
				'DriverError',
				(error) =>
					new IntegrationsAPIError({
						error: `Failed to get database driver: ${error.message}`,
					})
			),
			Effect.flatMap((driver) =>
				Effect.tryPromise({
					try: async () => {
						if (payload.type === 'query') {
							const r = await driver.query(payload.statement);
							return {
								type: payload.type,
								id: payload.id,
								data: r,
							};
						}
						const r = await driver.batch(payload.statements as string[]);
						return {
							type: payload.type,
							id: payload.id,
							data: r,
						};
					},
					catch: (cause) =>
						new QuickEscapeError(
							DbStudioQueryError.make({
								id: payload.id,
								type: payload.type,
								error: cause instanceof Error ? cause.message : String(cause),
							})
						),
				})
			),
			Effect.catchTag('QuickEscapeError', ({ data }) => Effect.succeed(data))
		)
	)
);

/**
 * Singleton instance of the APICore.
 */
let apiCore: APICore<
	APIContext,
	Effect.Effect<HttpServerResponse.HttpServerResponse, HttpBodyError, never>
>;

/**
 * Creates the core API handlers for the storage manager.
 */
function makeCore() {
	const run = (
		_try: StorageAPIEndpointFn<
			APIContext,
			Effect.Effect<HttpServerResponse.HttpServerResponse, HttpBodyError, never>
		>
	) =>
		AstroAPIContext.pipe(
			Effect.flatMap((ctx) =>
				Effect.tryPromise({
					try: () => _try(ctx),
					catch: (error) =>
						new IntegrationsAPIError({
							error: `Failed to handle storage manager request: ${error instanceof Error ? error.message : String(error)}`,
						}),
				})
			),
			Effect.flatten,
			Effect.catchTag(
				'HttpBodyError',
				() =>
					new IntegrationsAPIError({
						error: 'Failed to parse request body',
					})
			)
		);
	return {
		post: run(apiCore.getPOST('locals')),
		put: run(apiCore.getPUT('locals')),
	};
}

/**
 * Retrieves the singleton instance of the APICore.
 *
 * This function initializes the APICore instance if it hasn't been created yet,
 * setting up the necessary context driver, URL mapping service, and API service module.
 *
 * @returns The singleton APICore instance.
 */
function getAPICore() {
	if (apiCore) {
		return makeCore();
	}

	// Instantiate the Effectify Astro context driver
	const effectifyAstroContextDriver = new EffectifyAstroContextDriver();

	// Instantiate the database
	const database = new UrlMappingDatabase();

	// Instantiate the URL mapping service
	const urlMappingService = new UrlMappingService(database);

	// Instantiate the API service module
	const apiService = new APIServiceModule(effectifyAstroContextDriver, urlMappingService);

	// Instantiate the API core
	apiCore = new APICore({
		driver: effectifyAstroContextDriver,
		urlMappingService: urlMappingService,
		storageDriver: apiService,
	});

	return makeCore();
}

/**
 * Storage manager API handler group.
 */
const storageManagerHandler = HttpApiBuilder.group(
	StudioCMSIntegrationsApiSpec,
	'storageManager',
	(handlers) =>
		handlers
			.handle('storageManager', () => getAPICore().post)
			.handle('storageManagerUpload', () => getAPICore().put)
);

/**
 * Merges the database studio handler and storage manager handler,
 * providing the Astro locals middleware.
 */
const integrationsHandlerDeps = Layer.merge(dbStudioHandler, storageManagerHandler);

/**
 * Provides the integration handlers layer.
 */
export const integrationsHandlers = HttpApiBuilder.layer(StudioCMSIntegrationsApiSpec).pipe(
	Layer.provide(integrationsHandlerDeps)
);

/**
 * Provides the live integration handlers layer.
 */
export const integrationsHandlersLive = integrationsHandlers.pipe(
	Layer.provide(AstroLocalsMiddlewareLive)
);
