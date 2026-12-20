import { Context, Effect, Layer } from 'effect';
import { CacheService } from 'effectify/cache';
import { cacheKeyGetters, cacheTags } from '../consts';

/**
 * Module for clearing cached data.
 */
export interface ClearModule {
	/**
	 * Clears a cached page by its ID.
	 * @param id - The ID of the page to clear from the cache.
	 * @returns An Effect that resolves when the operation is complete.
	 */
	page: {
		/**
		 * Clears a cached page by its ID.
		 * @param id - The ID of the page to clear from the cache.
		 * @returns An Effect that resolves when the operation is complete.
		 */
		byId: (id: string) => Effect.Effect<void, never, never>;
	};
	/**
	 * Clears cached data related to various entities.
	 * @returns An Effect that resolves when the operation is complete.
	 */
	pages: Effect.Effect<void, never, never>;
	/**
	 * Clears cached data related to the latest NPM package versions.
	 * @returns An Effect that resolves when the operation is complete.
	 */
	latestVersion: Effect.Effect<void, never, never>;
	/**
	 * Clears cached folder trees and page folder trees.
	 * @returns An Effect that resolves when the operation is complete.
	 */
	folderTree: Effect.Effect<void, never, never>;
	/**
	 * Clears the cached folder list.
	 * @returns An Effect that resolves when the operation is complete.
	 */
	folderList: Effect.Effect<void, never, never>;
}

/**
 * Creates the SDK clear module using the cache service.
 */
const makeSdkClearModule: Effect.Effect<ClearModule, never, CacheService> = CacheService.pipe(
	Effect.map(({ invalidateTags, delete: deleteEntry }) => ({
		page: {
			byId: Effect.fn((id: string) => deleteEntry(cacheKeyGetters.page(id))),
		},
		pages: invalidateTags([
			...cacheTags.pages,
			...cacheTags.pageFolderTree,
			...cacheTags.folderTree,
			...cacheTags.folderList,
		]),
		latestVersion: invalidateTags(cacheTags.npmPackage),
		folderTree: invalidateTags([...cacheTags.folderTree, ...cacheTags.pageFolderTree]),
		folderList: invalidateTags(cacheTags.folderList),
	}))
);

/**
 * SDKClearModule provides a service for clearing cached data.
 */
export class SDKClearModule extends Context.Service<SDKClearModule, ClearModule>()(
	'SDKClearModule'
) {
	/**
	 * Creates a Layer for the SDKClearModule.
	 * @returns A Layer that provides the SDKClearModule service.
	 */
	static Make = (): Layer.Layer<SDKClearModule, never, CacheService> =>
		Layer.effect(this, makeSdkClearModule);
}
