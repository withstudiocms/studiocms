import { Context, Effect, Layer, Schema } from 'effect';
import { CacheService } from 'effectify/cache';
import type { Merge } from 'effectify/merge';
import { cacheKeyGetters, cacheTags } from '../consts';
import { DBClientLive, type SDKDefaults, type StorageManagerResolver } from '../context';
import { StudioCMSSDKError } from '../errors';
import {
	StudioCMSPageContent,
	StudioCMSPageData,
	StudioCMSPageDataCategories,
	StudioCMSPageDataTags,
	StudioCMSPageFolderStructure,
	StudioCMSPermissions,
} from '../tables';
import type {
	CombinedPageData,
	CombinedPageUpdateData,
	ConfigFinal,
	DynamicConfigEntry,
	FolderListItem,
	FolderNode,
	LatestNPMVersion,
	StudioCMSSiteConfig,
	tsPageContent,
	tsPageDataCategories,
	tsPageDataTags,
	tsPageFolder,
	tsPermissions,
} from '../types';
import { SDKClearModule } from './clear';
import { SDKConfigModule } from './config';
import { SDKGetModule } from './get';

/**
 * Update Module
 *
 * Interface defining the update operations for the SDK.
 */
export interface UpdateModule {
	/**
	 * Update Page Content
	 *
	 * @param data - The page content data to update.
	 * @returns The updated page content.
	 */
	pageContent: (
		input: tsPageContent['Update']['Type']
	) => Effect.Effect<tsPageContent['Select']['Type'], StudioCMSSDKError, never>;
	/**
	 * Update Tag
	 *
	 * @param data - The tag data to update.
	 * @returns The updated tag.
	 */
	tags: (
		input: tsPageDataTags['Update']['Type']
	) => Effect.Effect<tsPageDataTags['Select']['Type'], StudioCMSSDKError, never>;
	/**
	 * Update Category
	 *
	 * @param data - The category data to update.
	 * @returns The updated category.
	 */
	categories: (
		input: tsPageDataCategories['Update']['Type']
	) => Effect.Effect<tsPageDataCategories['Select']['Type'], StudioCMSSDKError, never>;
	/**
	 * Update Permissions
	 *
	 * @param data - The permissions data to update.
	 * @returns The updated permissions.
	 */
	permissions: (
		input: tsPermissions['Update']['Type']
	) => Effect.Effect<tsPermissions['Select']['Type'], StudioCMSSDKError, never>;
	/**
	 * Update Folder Tree Cache
	 */
	folderTree: Effect.Effect<FolderNode[], StudioCMSSDKError, never>;
	/**
	 * Update Folder List Cache
	 */
	folderList: Effect.Effect<FolderListItem[], StudioCMSSDKError, never>;
	/**
	 * Update Folder Entry and Invalidate Related Caches
	 *
	 * @param data - The folder entry data to update.
	 * @returns The updated folder entry.
	 */
	folder: (
		data: tsPageFolder['Update']['Type']
	) => Effect.Effect<tsPageFolder['Select']['Type'], StudioCMSSDKError, never>;
	/**
	 * Update Latest NPM Package Version
	 */
	latestVersion: () => Effect.Effect<LatestNPMVersion, StudioCMSSDKError, never>;
	/**
	 * Update Site Configuration
	 */
	siteConfig: (
		data: ConfigFinal<StudioCMSSiteConfig>
	) => Effect.Effect<DynamicConfigEntry<StudioCMSSiteConfig>, StudioCMSSDKError, never>;
	/**
	 * Page Operations
	 */
	page: {
		/**
		 * Update Page by ID
		 */
		byId: (
			pageId: string,
			data: CombinedPageUpdateData
		) => Effect.Effect<CombinedPageData | undefined, StudioCMSSDKError, never>;
		/**
		 * Update Page by Slug
		 */
		bySlug: (
			slug: string,
			data: CombinedPageUpdateData
		) => Effect.Effect<CombinedPageData | undefined, StudioCMSSDKError, never>;
	};
}

/**
 * Make SDK Update Module Layer
 */
const makeSdkUpdateModule: Effect.Effect<
	UpdateModule,
	never,
	DBClientLive | CacheService | SDKClearModule | SDKGetModule | SDKConfigModule
> = Effect.gen(function* () {
	const [{ withCodec }, CACHE, CLEAR, GET, CONFIG] = yield* Effect.all([
		DBClientLive,
		CacheService,
		SDKClearModule,
		SDKGetModule,
		SDKConfigModule,
	]);

	/**
	 * Update Page Content Operation
	 */
	const _updatePageContent = withCodec({
		encoder: StudioCMSPageContent.Update,
		decoder: StudioCMSPageContent.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.updateTable('StudioCMSPageContent')
						.set(data)
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageContent')
						.selectAll()
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Update Tag Operation
	 */
	const _updateTag = withCodec({
		encoder: StudioCMSPageDataTags.Update,
		decoder: StudioCMSPageDataTags.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.updateTable('StudioCMSPageDataTags')
						.set(data)
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageDataTags')
						.selectAll()
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Update Category Operation
	 */
	const _updateCategory = withCodec({
		encoder: StudioCMSPageDataCategories.Update,
		decoder: StudioCMSPageDataCategories.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.updateTable('StudioCMSPageDataCategories')
						.set(data)
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageDataCategories')
						.selectAll()
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Update Permission Operation
	 */
	const _updatePermission = withCodec({
		encoder: StudioCMSPermissions.Update,
		decoder: StudioCMSPermissions.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.updateTable('StudioCMSPermissions')
						.set(data)
						.where('user', '=', data.user)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPermissions')
						.selectAll()
						.where('user', '=', data.user)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Update Folder Entry Operation
	 */
	const _updateFolderEntry = withCodec({
		encoder: StudioCMSPageFolderStructure.Update,
		decoder: StudioCMSPageFolderStructure.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.updateTable('StudioCMSPageFolderStructure')
						.set(data)
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageFolderStructure')
						.selectAll()
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Update Page Data Entry Operation
	 */
	const _updatePageDataEntry = withCodec({
		encoder: StudioCMSPageData.Update,
		decoder: StudioCMSPageData.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.updateTable('StudioCMSPageData')
						.set(data)
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageData')
						.selectAll()
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Find Page Data by Slug
	 */
	const _findPageDataBySlug = withCodec({
		encoder: Schema.String,
		decoder: StudioCMSPageData.Select,
		callbackFn: (db, slug: string) =>
			db((client) =>
				client
					.selectFrom('StudioCMSPageData')
					.where('slug', '=', slug)
					.selectAll()
					.executeTakeFirstOrThrow()
			),
	});

	// =====================================
	// Helpers
	// =====================================

	/**
	 * Update Folder Tree Cache
	 */
	const _updateFolderTree = CLEAR.folderTree.pipe(Effect.flatMap(GET.folderTree));

	/**
	 * Update Folder List Cache
	 */
	const _updateFolderList = CLEAR.folderList.pipe(Effect.flatMap(GET.folderList));

	/**
	 * Update Folder Entry and Invalidate Related Caches
	 */
	const _updateFolderEntryAndInvalidate = Effect.fn(
		(data: (typeof StudioCMSPageFolderStructure.Update)['Type']) =>
			_updateFolderEntry(data).pipe(
				Effect.flatMap((src) => _updateFolderTree.pipe(Effect.as(src))),
				Effect.flatMap((src) => _updateFolderList.pipe(Effect.as(src)))
			)
	);

	/**
	 * Update Latest NPM Package Version
	 */
	const _updateLatestVersion = Effect.fn(() =>
		CACHE.invalidateTags(cacheTags.npmPackage).pipe(Effect.flatMap(GET.latestVersion))
	);

	/**
	 * Update Folder Tree and List Cache
	 */
	const _updateFolderTreeAndList = Effect.all([_updateFolderTree, _updateFolderList]);

	/**
	 * Update Page by ID
	 */
	const _updatePageById = Effect.fn((pageId: string, data: CombinedPageUpdateData) =>
		Effect.all([
			_updatePageDataEntry(data.pageData),
			_updatePageContent(data.pageContent),
			CACHE.delete(cacheKeyGetters.page(pageId)),
		]).pipe(
			Effect.tap(() => _updateFolderTreeAndList),
			Effect.flatMap(() => GET.page.byId(pageId))
		)
	);

	/**
	 * Find Page ID by Slug
	 */
	const _findPageIdBySlug = Effect.fn((slug: string) =>
		_findPageDataBySlug(slug).pipe(Effect.map(({ id }) => id))
	);

	/**
	 * Update Page by ID Piped Helper
	 */
	const _updatePageByIdPiped = (data: CombinedPageUpdateData) =>
		Effect.fn((id: string) => _updatePageById(id, data));

	/**
	 * Update Page by Slug
	 */
	const _updatePageBySlug = Effect.fn((slug: string, data: CombinedPageUpdateData) =>
		_findPageIdBySlug(slug).pipe(Effect.flatMap(_updatePageByIdPiped(data)))
	);

	// =====================================
	// Exposed Module Operations
	// =====================================

	/**
	 * SDK Update Module
	 */
	return {
		pageContent: (input) =>
			_updatePageContent(input).pipe(Effect.catch((error) => new StudioCMSSDKError(error))),
		tags: (input) => _updateTag(input).pipe(Effect.catch((error) => new StudioCMSSDKError(error))),
		categories: (input) =>
			_updateCategory(input).pipe(Effect.catch((error) => new StudioCMSSDKError(error))),
		permissions: (input) =>
			_updatePermission(input).pipe(Effect.catch((error) => new StudioCMSSDKError(error))),
		folderTree: _updateFolderTree,
		folderList: _updateFolderList,
		folder: (input) =>
			_updateFolderEntryAndInvalidate(input).pipe(
				Effect.catch((error) => new StudioCMSSDKError(error))
			),
		latestVersion: _updateLatestVersion,
		siteConfig: CONFIG.siteConfig.update,
		page: {
			byId: (pageId, data) =>
				_updatePageById(pageId, data).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
			bySlug: (slug, data) =>
				_updatePageBySlug(slug, data).pipe(
					Effect.catch((error) => new StudioCMSSDKError({ cause: error, message: error.message }))
				),
		},
	};
});

/**
 * SDK Update Module Service
 */
export class SDKUpdateModule extends Context.Service<SDKUpdateModule, UpdateModule>()(
	'SDKUpdateModule'
) {
	/**
	 * Make SDK Update Module Layer
	 */
	static Make = (
		deps: Layer.Layer<
			SDKClearModule | SDKConfigModule | SDKGetModule,
			StudioCMSSDKError,
			CacheService | SDKDefaults | DBClientLive | StorageManagerResolver | Merge
		>
	) => Layer.effect(this, makeSdkUpdateModule).pipe(Layer.provide(deps));
}
