import { Context, Duration, Effect, Layer } from 'effect';
import { CacheService } from 'effectify/cache';
import type { Merge } from 'effectify/merge';
import { cacheKeyGetters, cacheTags } from '../consts';
import type { DBClientLive, SDKDefaults, StorageManagerResolver } from '../context';
import type { StudioCMSSDKError } from '../errors';
import { SDKGetModule } from './get';
import { SDKPluginsModule } from './plugins';

/**
 * Middleware Module
 *
 * Defines the interface for middleware-related operations.
 */
export interface MiddlewareModule {
	/**
	 * Memoized effect to verify middleware caches.
	 *
	 * This effect uses memoization to cache the results of the verification process,
	 * ensuring that repeated calls with the same parameters do not result in redundant
	 * operations. It is tagged appropriately for cache management.
	 */
	verifyCache: () => Effect.Effect<void, StudioCMSSDKError, never>;
}

/**
 * Creates the SDK middleware module effect.
 *
 * This effect constructs the middleware module with its dependencies and provides
 * the implementation for the verifyCache operation.
 */
const makeSdkMiddlewareModule: Effect.Effect<
	MiddlewareModule,
	never,
	SDKGetModule | SDKPluginsModule | CacheService
> = Effect.all({ get: SDKGetModule, plugins: SDKPluginsModule, cache: CacheService }).pipe(
	Effect.map(({ get, plugins, cache }) => ({
		verifyCache: Effect.fn(() =>
			cache
				.memoize(
					cacheKeyGetters.middleware(),
					Effect.log('Verifying middleware caches...').pipe(
						Effect.map(() => Date.now()),
						Effect.flatMap((startTime) =>
							Effect.all({
								pages: get.pages(true),
								folderTree: get.folderTree(),
								pageFolderTree: get.pageFolderTree(),
								folderList: get.folderList(),
								siteConfig: get.siteConfig(),
								pluginData: plugins.initPluginDataCache(),
								startTime: Effect.succeed(startTime),
							})
						),
						Effect.map(({ startTime }) => ({ startTime, endTime: Date.now() })),
						Effect.flatMap(({ startTime, endTime }) =>
							Effect.log(`Middleware caches verified in ${endTime - startTime}ms.`)
						)
					),
					{
						tags: cacheTags.middleware,
						ttl: Duration.minutes(30),
					}
				)
				.pipe(Effect.tap(() => Effect.logDebug('Completed middleware cache verification.')))
		),
	}))
);

/**
 * SDK Middleware Module
 *
 * Provides the implementation for the middleware-related operations defined in the MiddlewareModule interface.
 */
export class SDKMiddlewareModule extends Context.Service<SDKMiddlewareModule, MiddlewareModule>()(
	'SDKMiddlewareModule'
) {
	/**
	 * Creates a live layer for the SDKMiddlewareModule.
	 *
	 * @param deps - The dependencies required for the middleware module.
	 * @returns A layer providing the SDKMiddlewareModule.
	 */
	static Make = (
		deps: Layer.Layer<
			SDKPluginsModule | SDKGetModule,
			StudioCMSSDKError,
			CacheService | SDKDefaults | DBClientLive | StorageManagerResolver | Merge
		>
	) => Layer.effect(this, makeSdkMiddlewareModule).pipe(Layer.provide(deps));
}
