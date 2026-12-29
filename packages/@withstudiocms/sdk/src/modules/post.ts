import { Context, Effect, Layer, pipe, Schema } from 'effect';
import { CacheService } from 'effectify/cache';
import type { Merge } from 'effectify/merge';
import { cacheTags } from '../consts';
import { DBClientLive, type SDKDefaults, type StorageManagerResolver } from '../context';
import { KillSwitch, StudioCMSSDKError } from '../errors';
import {
	StudioCMSDiffTracking,
	StudioCMSPageContent,
	StudioCMSPageData,
	StudioCMSPageDataCategories,
	StudioCMSPageDataTags,
	StudioCMSPageFolderStructure,
	StudioCMSPermissions,
} from '../tables';
import type {
	CombinedInsertContent,
	CombinedPageData,
	MultiPageInsert,
	OptionalId,
	tsPageDataCategories,
	tsPageDataTags,
} from '../types';
import { SDKClearModule } from './clear';
import { SDKGetModule } from './get';
import { SDKUpdateModule } from './update';
import { SDKUtilModule } from './util';

/**
 * Post module interface for the StudioCMS SDK.
 */
export interface PostModule {
	/**
	 * Database entry point for page-related operations.
	 */
	databaseEntry: {
		/**
		 * Inserts a new page along with its content into the database.
		 *
		 * @param pageData - The data for the new page, excluding the ID.
		 * @param pageContent - The content for the new page.
		 * @returns An effect that resolves to an object containing the IDs of the newly inserted page data and content.
		 */
		pages: (
			pageData: OptionalId<string, (typeof StudioCMSPageData)['Insert']['Type']>,
			pageContent: CombinedInsertContent
		) => Effect.Effect<
			{
				pageData: {
					readonly id: string;
				};
				pageContent: {
					readonly id: string;
				};
			},
			StudioCMSSDKError,
			never
		>;
		/**
		 * Inserts a new page content entry into the database.
		 *
		 * @param data - The page content data to be inserted.
		 * @returns An effect that resolves to the ID of the newly inserted page content.
		 */
		pageContent: (input: typeof StudioCMSPageContent.Insert.Type) => Effect.Effect<
			{
				readonly id: string;
			},
			StudioCMSSDKError,
			never
		>;
		/**
		 * Inserts a new page data tag into the database.
		 *
		 * @param tag - The tag data to be inserted.
		 * @returns An effect that resolves to the ID of the newly inserted tag.
		 */
		tags: (tag: OptionalId<number, tsPageDataTags['Insert']['Type']>) => Effect.Effect<
			{
				readonly id: number;
			},
			StudioCMSSDKError,
			never
		>;
		/**
		 * Inserts a new page data category into the database.
		 *
		 * @param category - The category data to be inserted.
		 * @returns An effect that resolves to the ID of the newly inserted category.
		 */
		categories: (
			category: OptionalId<number, tsPageDataCategories['Insert']['Type']>
		) => Effect.Effect<
			{
				readonly id: number;
			},
			StudioCMSSDKError,
			never
		>;
		/**
		 * Inserts a new permission entry for a user into the database.
		 *
		 * @param userId - The ID of the user for whom the permission is to be created.
		 * @param rank - The rank of the permission to be assigned.
		 * @returns An effect that resolves to the newly inserted permission entry.
		 */
		permissions: (
			userId: string,
			rank: (typeof StudioCMSPermissions.Insert.Type)['rank']
		) => Effect.Effect<typeof StudioCMSPermissions.Select.Type, StudioCMSSDKError, never>;
		/**
		 * Inserts a new diff tracking entry into the database.
		 *
		 * @param data - The diff tracking data to be inserted.
		 * @returns An effect that resolves to the newly inserted diff tracking entry.
		 */
		diffTracking: (
			data: OptionalId<string, (typeof StudioCMSDiffTracking)['Insert']['Type']>
		) => Effect.Effect<(typeof StudioCMSDiffTracking)['Select']['Type'], StudioCMSSDKError, never>;
		/**
		 * Inserts a new folder structure entry into the database.
		 *
		 * @param data - The folder structure data to be inserted.
		 * @returns An effect that resolves to the newly inserted folder structure entry.
		 */
		folder: (
			data: OptionalId<string, (typeof StudioCMSPageFolderStructure)['Insert']['Type']>
		) => Effect.Effect<
			(typeof StudioCMSPageFolderStructure)['Select']['Type'],
			StudioCMSSDKError,
			never
		>;
	};
	/**
	 * Database entries point for batch operations.
	 */
	databaseEntries: {
		/**
		 * Inserts an array of new page data tags into the database.
		 *
		 * @param tags - The array of tag data to be inserted.
		 * @returns An effect that resolves to an array of IDs of the newly inserted tags.
		 */
		tags: (tags: OptionalId<number, tsPageDataTags['Insert']['Type']>[]) => Effect.Effect<
			{
				readonly id: number;
			}[],
			StudioCMSSDKError,
			never
		>;
		/**
		 * Inserts an array of new page data categories into the database.
		 *
		 * @param categories - The array of category data to be inserted.
		 * @returns An effect that resolves to an array of IDs of the newly inserted categories.
		 */
		categories: (
			categories: OptionalId<number, tsPageDataCategories['Insert']['Type']>[]
		) => Effect.Effect<
			{
				readonly id: number;
			}[],
			StudioCMSSDKError,
			never
		>;
		/**
		 * Inserts an array of new permissions into the database.
		 *
		 * @param permissions - The array of permission data to be inserted.
		 * @returns An effect that resolves to an array of newly inserted permission entries.
		 */
		permissions: (
			permissions: { userId: string; rank: (typeof StudioCMSPermissions.Insert.Type)['rank'] }[]
		) => Effect.Effect<(typeof StudioCMSPermissions.Select.Type)[], StudioCMSSDKError, never>;
		/**
		 * Inserts an array of new pages along with their content into the database.
		 *
		 * @param data - An array of PageInsert objects containing page data and content.
		 * @returns An effect that resolves to an array of objects containing the IDs of the newly inserted page data and content for each page.
		 */
		pages: (pages: MultiPageInsert) => Effect.Effect<
			{
				pageData: {
					readonly id: string;
				};
				pageContent: {
					readonly id: string;
				};
			}[],
			StudioCMSSDKError,
			never
		>;
	};
	/**
	 * Inserts a new folder structure entry into the database, ensuring it has an ID.
	 *
	 * @param data - The folder structure data to be inserted.
	 * @returns An effect that resolves to the newly inserted folder structure entry.
	 */
	folder: (
		data: OptionalId<string, (typeof StudioCMSPageFolderStructure)['Insert']['Type']>
	) => Effect.Effect<typeof StudioCMSPageFolderStructure.Insert.Type, StudioCMSSDKError, never>;
	/**
	 * Inserts a new page along with its content into the database.
	 *
	 * @param pageData - The data for the new page, excluding the ID.
	 * @param pageContent - The content for the new page.
	 * @returns An effect that resolves to the newly inserted page data.
	 */
	page: (input: {
		pageData: OptionalId<string, (typeof StudioCMSPageData)['Insert']['Type']>;
		pageContent: CombinedInsertContent;
	}) => Effect.Effect<CombinedPageData | undefined, StudioCMSSDKError, never>;
}

/**
 * Creates the SDK post module with all necessary database operations.
 */
const makeSdkPostModule: Effect.Effect<
	PostModule,
	never,
	DBClientLive | SDKClearModule | SDKUpdateModule | SDKGetModule | SDKUtilModule | CacheService
> = Effect.gen(function* () {
	const [
		{ withCodec },
		clear,
		update,
		GET,
		{
			Generators: { generateRandomIDNumber },
		},
		{ invalidateTags },
	] = yield* Effect.all([
		DBClientLive,
		SDKClearModule,
		SDKUpdateModule,
		SDKGetModule,
		SDKUtilModule,
		CacheService,
	]);

	// ==============================================
	// DB Operations
	// ==============================================

	/**
	 * Inserts a new page data entry into the database.
	 *
	 * @param data - The page data to be inserted.
	 * @returns An effect that resolves to the ID of the newly inserted page data.
	 */
	const _insertPageData = withCodec({
		encoder: StudioCMSPageData.Insert,
		decoder: Schema.Struct({
			id: Schema.String,
		}),
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSPageData').values(data).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageData')
						.select(['id'])
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Inserts a new page content entry into the database.
	 *
	 * @param data - The page content data to be inserted.
	 * @returns An effect that resolves to the ID of the newly inserted page content.
	 */
	const _insertPageContent = withCodec({
		encoder: StudioCMSPageContent.Insert,
		decoder: Schema.Struct({
			id: Schema.String,
		}),
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSPageContent').values(data).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageContent')
						.select(['id'])
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Inserts a new page data tag entry into the database.
	 *
	 * @param data - The page data tag to be inserted.
	 * @returns An effect that resolves to the ID of the newly inserted page data tag.
	 */
	const _insertTagData = withCodec({
		encoder: StudioCMSPageDataTags.Insert,
		decoder: Schema.Struct({
			id: Schema.Number,
		}),
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSPageDataTags').values(data).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageDataTags')
						.select(['id'])
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Inserts a new page data category entry into the database.
	 *
	 * @param data - The page data category to be inserted.
	 * @returns An effect that resolves to the ID of the newly inserted page data category.
	 */
	const _insertCategoryData = withCodec({
		encoder: StudioCMSPageDataCategories.Insert,
		decoder: Schema.Struct({
			id: Schema.Number,
		}),
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.insertInto('StudioCMSPageDataCategories')
						.values(data)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageDataCategories')
						.select(['id'])
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Retrieves the permissions for a specific user.
	 *
	 * @param userId - The ID of the user whose permissions are to be retrieved.
	 * @returns An effect that resolves to the user's permissions.
	 */
	const _getUserPermission = withCodec({
		encoder: Schema.String,
		decoder: StudioCMSPermissions.Select,
		callbackFn: (db, userId: string) =>
			db((client) =>
				client
					.selectFrom('StudioCMSPermissions')
					.selectAll()
					.where('user', '=', userId)
					.executeTakeFirstOrThrow()
			),
	});

	/**
	 * Inserts a new permission entry for a user into the database.
	 *
	 * @param data - The permission data to be inserted.
	 * @returns An effect that resolves to the newly inserted permission entry.
	 */
	const _insertNewUserPermission = withCodec({
		encoder: StudioCMSPermissions.Insert,
		decoder: StudioCMSPermissions.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSPermissions').values(data).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPermissions')
						.selectAll()
						.where('user', '=', data.user)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Inserts a new diff tracking entry into the database.
	 *
	 * @param data - The diff tracking data to be inserted.
	 * @returns An effect that resolves to the newly inserted diff tracking entry.
	 */
	const _insertNewDiffTracking = withCodec({
		encoder: StudioCMSDiffTracking.Insert,
		decoder: StudioCMSDiffTracking.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSDiffTracking').values(data).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSDiffTracking')
						.selectAll()
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Inserts a new folder structure entry into the database.
	 *
	 * @param data - The folder structure data to be inserted.
	 * @returns An effect that resolves to the newly inserted folder structure entry.
	 */
	const _insertNewFolder = withCodec({
		encoder: StudioCMSPageFolderStructure.Insert,
		decoder: StudioCMSPageFolderStructure.Select,
		callbackFn: (db, data) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.insertInto('StudioCMSPageFolderStructure')
						.values(data)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPageFolderStructure')
						.selectAll()
						.where('id', '=', data.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	// ==============================================
	// Helpers
	// ==============================================

	/**
	 * Generate a random UUID string.
	 *
	 * @returns An effect that resolves to a random UUID string.
	 */
	const _randomUUIDString = Effect.fn(() => Effect.succeed(crypto.randomUUID().toString()));

	/**
	 * Picks the ID from the provided page data or generates a new one if not present.
	 *
	 * @param data - The page data which may or may not contain an ID.
	 * @returns An effect that resolves to the page data with an ensured ID.
	 */
	const _pageDataIdOrGenerateUUID = Effect.fn(function* (
		data: OptionalId<string, (typeof StudioCMSPageData)['Insert']['Type']>
	) {
		const id = data.id || (yield* _randomUUIDString());
		return { id, ...data };
	});

	/**
	 * Inserts a new page along with its content into the database.
	 *
	 * @param pageData - The data for the new page, excluding the ID.
	 * @param pageContent - The content for the new page.
	 * @returns An effect that resolves to an object containing the IDs of the newly inserted page data and content.
	 */
	const _insertNewPageWithContent = Effect.fn(
		(
			pageData: OptionalId<string, (typeof StudioCMSPageData)['Insert']['Type']>,
			pageContent: CombinedInsertContent
		) =>
			Effect.all({
				pageData: _pageDataIdOrGenerateUUID(pageData),
				pageContent: Effect.succeed(pageContent),
			}).pipe(
				Effect.flatMap(({ pageData: { id, contentLang, ...basePageData }, pageContent }) =>
					Effect.all({
						pageData: _insertPageData({
							...basePageData,
							id,
							contentLang,
						}),
						pageContent: _insertPageContent({
							id: crypto.randomUUID().toString(),
							contentId: id,
							contentLang: contentLang,
							content: pageContent.content || '',
						}),
					})
				),
				Effect.tap(() => invalidateTags(cacheTags.pages))
			),
		Effect.catch((error) => new StudioCMSSDKError(error))
	);

	/**
	 * Inserts an array of new pages along with their content into the database.
	 *
	 * @param data - An array of PageInsert objects containing page data and content.
	 * @returns An effect that resolves to an array of objects containing the IDs of the newly inserted page data and content for each page.
	 */
	const _insertPageWithContentArray = Effect.fn((pages: MultiPageInsert) =>
		Effect.all(
			pages.map(({ pageData, pageContent }) => _insertNewPageWithContent(pageData, pageContent))
		)
	);

	/**
	 * Picks the ID from the provided data or generates a new one if not present.
	 *
	 * @param data - The data which may or may not contain an ID.
	 * @returns An effect that resolves to the data with an ensured ID.
	 */
	const _pickIdOrGenerate = Effect.fn(function* <T extends { id?: number }>(
		data: OptionalId<number, T>
	) {
		let id: number;
		if ('id' in data && typeof data.id === 'number' && !Number.isNaN(data.id) && data.id > 0) {
			id = data.id;
		} else {
			id = yield* generateRandomIDNumber(9);
		}
		return { id, ...data };
	});

	/**
	 * Inserts a new tag into the database, ensuring it has an ID.
	 *
	 * @param tag - The tag data to be inserted.
	 * @returns An effect that resolves to the ID of the newly inserted tag.
	 */
	const _insertNewTag = Effect.fn((tag: OptionalId<number, tsPageDataTags['Insert']['Type']>) =>
		_pickIdOrGenerate(tag).pipe(
			Effect.flatMap(_insertTagData),
			Effect.tap(() => invalidateTags(cacheTags.tags)),
			Effect.catch((error) => new StudioCMSSDKError(error))
		)
	);

	/**
	 * Inserts an array of new tags into the database.
	 *
	 * @param tags - The array of tag data to be inserted.
	 * @returns An effect that resolves to an array of IDs of the newly inserted tags.
	 */
	const _insertTagArray = Effect.fn(
		(tags: OptionalId<number, tsPageDataTags['Insert']['Type']>[]) =>
			Effect.all(tags.map((tag) => _insertNewTag(tag)))
	);

	/**
	 * Inserts a new category into the database, ensuring it has an ID.
	 *
	 * @param category - The category data to be inserted.
	 * @returns An effect that resolves to the ID of the newly inserted category.
	 */
	const _insertNewCategory = Effect.fn(
		(category: OptionalId<number, tsPageDataCategories['Insert']['Type']>) =>
			_pickIdOrGenerate(category).pipe(
				Effect.flatMap(_insertCategoryData),
				Effect.tap(() => invalidateTags(cacheTags.categories)),
				Effect.catch((error) => new StudioCMSSDKError(error))
			)
	);

	/**
	 * Inserts an array of new categories into the database.
	 *
	 * @param categories - The array of category data to be inserted.
	 * @returns An effect that resolves to an array of IDs of the newly inserted categories.
	 */
	const _insertCategoryArray = Effect.fn(
		(categories: OptionalId<number, tsPageDataCategories['Insert']['Type']>[]) =>
			Effect.all(categories.map((category) => _insertNewCategory(category)))
	);

	/**
	 * Inserts a new permission entry for a user into the database.
	 *
	 * @param userId - The ID of the user for whom the permission is to be created.
	 * @param rank - The rank of the permission to be assigned.
	 * @returns An effect that resolves to the newly inserted permission entry.
	 */
	const _insertNewPermission = Effect.fn(
		(userId: string, rank: (typeof StudioCMSPermissions.Insert.Type)['rank']) =>
			_getUserPermission(userId).pipe(
				Effect.flatMap((exists) =>
					exists ? Effect.fail(new KillSwitch()) : Effect.succeed({ user: userId, rank })
				),
				Effect.flatMap((data) => _insertNewUserPermission(data)),
				Effect.catchTag('KillSwitch', () =>
					Effect.fail(
						new StudioCMSSDKError({
							cause: 'Permission for user already exists, Please update instead.',
						})
					)
				),
				Effect.catch((error) => new StudioCMSSDKError(error))
			)
	);

	/**
	 * Inserts an array of new permissions into the database.
	 *
	 * @param permissions - The array of permission data to be inserted.
	 * @returns An effect that resolves to an array of newly inserted permission entries.
	 */
	const _insertPermissionArray = Effect.fn(
		(permissions: { userId: string; rank: (typeof StudioCMSPermissions.Insert.Type)['rank'] }[]) =>
			Effect.all(permissions.map(({ userId, rank }) => _insertNewPermission(userId, rank)))
	);

	/**
	 * Inserts a new diff tracking entry into the database, ensuring it has an ID.
	 *
	 * @param data - The diff tracking data to be inserted.
	 * @returns An effect that resolves to the newly inserted diff tracking entry.
	 */
	const _insertDiffTracking = Effect.fn(
		(data: OptionalId<string, (typeof StudioCMSDiffTracking)['Insert']['Type']>) =>
			pipe(
				data.id
					? Effect.succeed(data as typeof StudioCMSDiffTracking.Insert.Type)
					: _randomUUIDString().pipe(Effect.map((id) => ({ id, ...data }))),
				Effect.flatMap((dataWithId) => _insertNewDiffTracking(dataWithId)),
				Effect.catch((error) => new StudioCMSSDKError(error))
			)
	);

	/**
	 * Inserts a new folder structure entry into the database, ensuring it has an ID.
	 *
	 * @param data - The folder structure data to be inserted.
	 * @returns An effect that resolves to the newly inserted folder structure entry.
	 */
	const _insertFolder = Effect.fn(
		(data: OptionalId<string, (typeof StudioCMSPageFolderStructure)['Insert']['Type']>) =>
			pipe(
				data.id
					? Effect.succeed(data as typeof StudioCMSPageFolderStructure.Insert.Type)
					: _randomUUIDString().pipe(Effect.map((id) => ({ id, ...data }))),
				Effect.flatMap((dataWithId) => _insertNewFolder(dataWithId)),
				Effect.catch((error) => new StudioCMSSDKError(error))
			)
	);

	/**
	 * Inserts a new folder structure entry into the database, ensuring it has an ID.
	 *
	 * @param data - The folder structure data to be inserted.
	 * @returns An effect that resolves to the newly inserted folder structure entry.
	 */
	const _mainInsertFolder = Effect.fn(
		(data: OptionalId<string, (typeof StudioCMSPageFolderStructure)['Insert']['Type']>) =>
			_insertFolder(data).pipe(Effect.tap(() => Effect.all([update.folderList, update.folderTree])))
	);

	/**
	 * Inserts a new page along with its content into the database.
	 *
	 * @param pageData - The data for the new page, excluding the ID.
	 * @param pageContent - The content for the new page.
	 * @returns An effect that resolves to the newly inserted page data.
	 */
	const _mainInsertPage = Effect.fn(
		({
			pageData,
			pageContent,
		}: {
			pageData: OptionalId<string, (typeof StudioCMSPageData)['Insert']['Type']>;
			pageContent: CombinedInsertContent;
		}) =>
			_insertNewPageWithContent(pageData, pageContent).pipe(
				Effect.flatMap(({ pageData: { id } }) => GET.page.byId(id)),
				Effect.tap(() =>
					Effect.all([
						clear.folderList,
						clear.folderTree,
						invalidateTags([
							...cacheTags.pages,
							...cacheTags.pageFolderTree,
							...cacheTags.folderTree,
						]),
					])
				)
			)
	);

	// ==============================================
	// Exposed API
	// ==============================================

	return {
		databaseEntry: {
			pages: _insertNewPageWithContent,
			pageContent: (input) =>
				_insertPageContent(input).pipe(Effect.catch((error) => new StudioCMSSDKError(error))),
			tags: _insertNewTag,
			categories: _insertNewCategory,
			permissions: _insertNewPermission,
			diffTracking: _insertDiffTracking,
			folder: _insertFolder,
		},
		databaseEntries: {
			tags: _insertTagArray,
			categories: _insertCategoryArray,
			permissions: _insertPermissionArray,
			pages: _insertPageWithContentArray,
		},
		folder: _mainInsertFolder,
		page: _mainInsertPage,
	};
});

/**
 * SDKPostModule is the service class for the SDK post module.
 * It provides a static Make method to create the module layer.
 */
export class SDKPostModule extends Context.Service<SDKPostModule, PostModule>()('SDKPostModule') {
	/**
	 * Creates the SDK post module layer with the given dependencies.
	 *
	 * @param deps - The layer containing the required dependencies.
	 * @returns A layer providing the SDK post module.
	 */
	static Make = (
		deps: Layer.Layer<
			SDKClearModule | SDKUtilModule | SDKGetModule | SDKUpdateModule,
			StudioCMSSDKError,
			CacheService | SDKDefaults | DBClientLive | StorageManagerResolver | Merge
		>
	) => Layer.effect(this, makeSdkPostModule).pipe(Layer.provide(deps));
}
