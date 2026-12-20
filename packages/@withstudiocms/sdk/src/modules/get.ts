import { Context, Effect, Layer, Schema } from 'effect';
import { CacheService } from 'effectify/cache';
import type { Merge } from 'effectify/merge';
import { cacheKeyGetters, cacheTags } from '../consts';
import { DBClientLive, SDKDefaults, type StorageManagerResolver } from '../context';
import { KillSwitch, StudioCMSSDKError } from '../errors';
import {
	StudioCMSPageData,
	StudioCMSPageDataCategories,
	StudioCMSPageDataTags,
	StudioCMSPageFolderStructure,
	StudioCMSPermissions,
	StudioCMSUsersTable,
} from '../tables';
import {
	type CombinedPageData,
	type CombinedRank,
	type CombinedUserData,
	type DynamicConfigEntry,
	type FolderListItem,
	type FolderNode,
	type LatestNPMVersion,
	type MetaOnlyPageData,
	type PageDataReturnType,
	type PaginateInput,
	type Ranks,
	ranks,
	type SingleRank,
	type StudioCMSSiteConfig,
	type tsPageDataCategoriesSelect,
	type tsPageDataSelect,
	type tsPageDataTagsSelect,
	type tsPageFolderSelect,
	type tsUsersSelect,
} from '../types';
import { SDKConfigModule } from './config';
import { SDKUtilModule } from './util';

/**
 * Helper type for partial permission list.
 *
 * @remarks
 * This type maps each rank to a function that returns an Effect yielding an array of SingleRank objects.
 */
type PartialPermissionList = Record<
	`${Ranks}s`,
	() => Effect.Effect<SingleRank[], StudioCMSSDKError, never>
>;

/**
 * Module for retrieving permission lists.
 */
interface GetPermissionsListsModule extends PartialPermissionList {
	/**
	 * Retrieves all combined ranks with their corresponding users.
	 *
	 * @returns An array of combined rank records.
	 */
	all: () => Effect.Effect<CombinedRank[], StudioCMSSDKError, never>;
}

/**
 * Module for retrieving users.
 */
interface GetUsersModule {
	/**
	 * Retrieves all users excluding the ghost user.
	 *
	 * @returns An array of user data records.
	 */
	all: () => Effect.Effect<CombinedUserData[], StudioCMSSDKError, never>;
	/**
	 * Retrieves a user by their ID.
	 *
	 * @param userId - The ID of the user to fetch.
	 * @returns The user data record if found, otherwise undefined.
	 */
	byId: (userId: string) => Effect.Effect<CombinedUserData | undefined, StudioCMSSDKError, never>;
	/**
	 * Retrieves a user by their username.
	 *
	 * @param username - The username of the user to fetch.
	 * @returns The user data record if found, otherwise undefined.
	 */
	byUsername: (
		username: string
	) => Effect.Effect<CombinedUserData | undefined, StudioCMSSDKError, never>;
	/**
	 * Retrieves a user by their email.
	 *
	 * @param email - The email of the user to fetch.
	 * @returns The user data record if found, otherwise undefined.
	 */
	byEmail: (email: string) => Effect.Effect<CombinedUserData | undefined, StudioCMSSDKError, never>;
}

/**
 * Module for retrieving pages.
 */
interface GetPagesModule {
	/**
	 * Retrieves a page by its ID.
	 *
	 * @param id - The ID of the page to fetch.
	 * @returns The page data record if found, otherwise undefined.
	 */
	byId: {
		(id: string): Effect.Effect<CombinedPageData | undefined, StudioCMSSDKError, never>;
		(
			id: string,
			metaOnly?: boolean
		): Effect.Effect<MetaOnlyPageData | undefined, StudioCMSSDKError, never>;
	};
	/**
	 * Retrieves a page by its slug.
	 *
	 * @param slug - The slug of the page to fetch.
	 * @returns The page data record if found, otherwise undefined.
	 */
	bySlug: {
		(slug: string): Effect.Effect<CombinedPageData | undefined, StudioCMSSDKError, never>;
		(
			slug: string,
			metaOnly?: boolean
		): Effect.Effect<MetaOnlyPageData | undefined, StudioCMSSDKError, never>;
	};
}

/**
 * Module for retrieving categories.
 */
interface GetCategoriesModule {
	/**
	 * Retrieves all categories.
	 *
	 * @returns An array of category records.
	 */
	getAll: () => Effect.Effect<readonly tsPageDataCategoriesSelect[], StudioCMSSDKError, never>;
	/**
	 * Retrieves a category by its ID.
	 *
	 * @param categoryId - The ID of the category to fetch.
	 * @returns The category record if found, otherwise undefined.
	 */
	byId: (
		categoryId: number
	) => Effect.Effect<tsPageDataCategoriesSelect | undefined, StudioCMSSDKError, never>;
	/**
	 * Retrieves a category by its slug.
	 *
	 * @param slug - The slug of the category to fetch.
	 * @returns The category record if found, otherwise undefined.
	 */
	bySlug: (
		slug: string
	) => Effect.Effect<tsPageDataCategoriesSelect | undefined, StudioCMSSDKError, never>;
}

/**
 * Module for retrieving tags.
 */
interface GetTagsModule {
	/**
	 * Retrieves all tags.
	 *
	 * @returns An array of tag records.
	 */
	getAll: () => Effect.Effect<readonly tsPageDataTagsSelect[], StudioCMSSDKError, never>;
	/**
	 * Retrieves a tag by its ID.
	 *
	 * @param tagId - The ID of the tag to fetch.
	 * @returns The tag record if found, otherwise undefined.
	 */
	byId: (
		tagId: number
	) => Effect.Effect<tsPageDataTagsSelect | undefined, StudioCMSSDKError, never>;
	/**
	 * Retrieves a tag by its slug.
	 *
	 * @param slug - The slug of the tag to fetch.
	 * @returns The tag record if found, otherwise undefined.
	 */
	bySlug: (
		slug: string
	) => Effect.Effect<tsPageDataTagsSelect | undefined, StudioCMSSDKError, never>;
}

/**
 * Main module for retrieving various entities.
 */
export interface GetModule {
	/**
	 * Lists of permissions categorized by user ranks.
	 */
	permissionsLists: GetPermissionsListsModule;
	/**
	 * User-related GET operations.
	 */
	users: GetUsersModule;
	/**
	 * Utilities to get pages by specific criteria.
	 */
	page: GetPagesModule;
	/**
	 * Category-related GET operations.
	 */
	categories: GetCategoriesModule;
	/**
	 * Tag-related GET operations.
	 */
	tags: GetTagsModule;
	/**
	 * Retrieves a folder by its ID.
	 *
	 * @param folderId - The ID of the folder to fetch.
	 * @returns The folder record if found, otherwise undefined.
	 */
	folder: (
		folderId: string
	) => Effect.Effect<tsPageFolderSelect | undefined, StudioCMSSDKError, never>;
	/**
	 * Retrieves the folder tree structure.
	 *
	 * @returns The folder tree structure.
	 */
	folderTree: () => Effect.Effect<FolderNode[], StudioCMSSDKError, never>;
	/**
	 * Retrieves a list of folders.
	 *
	 * @returns An array of folder records.
	 */
	folderList: () => Effect.Effect<FolderListItem[], StudioCMSSDKError, never>;
	/**
	 * Retrieves the site configuration.
	 *
	 * @returns The site configuration object.
	 */
	siteConfig: () => Effect.Effect<
		DynamicConfigEntry<StudioCMSSiteConfig> | undefined,
		StudioCMSSDKError,
		never
	>;
	/**
	 * Retrieves the latest version of StudioCMS from NPM.
	 *
	 * @returns The latest version string.
	 */
	latestVersion: () => Effect.Effect<LatestNPMVersion, StudioCMSSDKError, never>;
	/**
	 * Retrieves all pages.
	 *
	 * @returns An array of page data records.
	 */
	pages: {
		(
			includeDrafts?: boolean | undefined,
			metaOnly?: false | undefined,
			paginate?: PaginateInput | undefined
		): Effect.Effect<CombinedPageData[], StudioCMSSDKError, never>;
		(
			includeDrafts?: boolean | undefined,
			metaOnly?: true,
			paginate?: PaginateInput
		): Effect.Effect<MetaOnlyPageData[], StudioCMSSDKError, never>;
	};
	/**
	 * Retrieves pages associated with a specific package.
	 *
	 * @param packageName - The name of the package to fetch pages for.
	 * @returns An array of page data records associated with the specified package.
	 */
	packagePages: {
		(packageName: string): Effect.Effect<CombinedPageData[], StudioCMSSDKError, never>;
		(
			packageName: string,
			metaOnly?: boolean
		): Effect.Effect<MetaOnlyPageData[], StudioCMSSDKError, never>;
	};
	/**
	 * Retrieves pages within a specific folder.
	 *
	 * @param idOrName - The ID or name of the folder.
	 * @returns An array of page data records within the specified folder.
	 */
	folderPages: {
		(
			idOrName: string,
			includeDrafts?: boolean | undefined,
			metaOnly?: false | undefined,
			paginate?: PaginateInput | undefined
		): Effect.Effect<CombinedPageData[], StudioCMSSDKError, never>;
		(
			idOrName: string,
			includeDrafts?: boolean | undefined,
			metaOnly?: true,
			paginate?: PaginateInput
		): Effect.Effect<MetaOnlyPageData[], StudioCMSSDKError, never>;
	};
	/**
	 * Retrieves the page folder tree structure.
	 *
	 * @returns The page folder tree structure.
	 */
	pageFolderTree: (
		excludeDrafts?: boolean
	) => Effect.Effect<FolderNode[], StudioCMSSDKError, never>;
}

const makeGetModuleService = Effect.gen(function* () {
	const [
		{ withCodec, withDecoder },
		{
			Users: { verifyRank, combineRanks },
			Collectors: { collectUserData, collectPageData },
			FolderTree: { buildFolderTree, getAvailableFolders, addPageToFolderTree },
			GetFromNPM: { getVersion },
		},
		{ siteConfig: sdkSiteConfig },
		{ GhostUserDefaults },
		{ memoize },
	] = yield* Effect.all([DBClientLive, SDKUtilModule, SDKConfigModule, SDKDefaults, CacheService]);

	// ===================================================
	// DB Operations
	// ===================================================

	/**
	 * Fetches all users from the database.
	 *
	 * @returns An array of user records from the StudioCMSUsersTable.
	 */
	const _getUsers = withDecoder({
		decoder: Schema.Array(StudioCMSUsersTable.Select),
		callbackFn: (db) =>
			db((client) => client.selectFrom('StudioCMSUsersTable').selectAll().execute()),
	});

	/**
	 * Fetches a user by their ID.
	 *
	 * @param userId - The ID of the user to fetch.
	 * @returns The user record if found, otherwise undefined.
	 */
	const _getUserById = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSUsersTable.Select),
		callbackFn: (db, userId) =>
			db((client) =>
				client
					.selectFrom('StudioCMSUsersTable')
					.selectAll()
					.where('id', '=', userId)
					.executeTakeFirst()
			),
	});

	/**
	 * Fetches a user by their username.
	 *
	 * @param username - The username of the user to fetch.
	 * @returns The user record if found, otherwise undefined.
	 */
	const _getUserByUsername = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSUsersTable.Select),
		callbackFn: (db, username) =>
			db((client) =>
				client
					.selectFrom('StudioCMSUsersTable')
					.selectAll()
					.where('username', '=', username)
					.executeTakeFirst()
			),
	});

	/**
	 * Fetches a user by their email.
	 *
	 * @param email - The email of the user to fetch.
	 * @returns The user record if found, otherwise undefined.
	 */
	const _getUserByEmail = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSUsersTable.Select),
		callbackFn: (db, email) =>
			db((client) =>
				client
					.selectFrom('StudioCMSUsersTable')
					.selectAll()
					.where('email', '=', email)
					.executeTakeFirst()
			),
	});

	/**
	 * Fetches all current permissions from the database.
	 *
	 * @returns An array of permission records from the StudioCMSPermissions table.
	 */
	const _getCurrentPermissions = withDecoder({
		decoder: Schema.Array(StudioCMSPermissions.Select),
		callbackFn: (db) =>
			db((client) => client.selectFrom('StudioCMSPermissions').selectAll().execute()),
	});

	/**
	 * Fetches a folder by its ID.
	 *
	 * @param folderId - The ID of the folder to fetch.
	 * @returns The folder record if found, otherwise undefined.
	 */
	const _getFolder = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSPageFolderStructure.Select),
		callbackFn: (db, folderId) =>
			db((client) =>
				client
					.selectFrom('StudioCMSPageFolderStructure')
					.selectAll()
					.where('id', '=', folderId)
					.executeTakeFirst()
			),
	});

	/**
	 * Fetches all pages from the database with pagination.
	 *
	 * @param pagination - The pagination input containing limit and offset.
	 * @returns An array of page records from the StudioCMSPageData table.
	 */
	const _getAllPagesPaginated = withCodec({
		encoder: Schema.Struct({
			limit: Schema.Number,
			offset: Schema.Number,
		}),
		decoder: Schema.Array(StudioCMSPageData.Select),
		callbackFn: (db, { limit, offset }) =>
			db((client) =>
				client
					.selectFrom('StudioCMSPageData')
					.selectAll()
					.orderBy('title', 'asc')
					.limit(limit)
					.offset(offset)
					.execute()
			),
	});

	/**
	 * Fetches all pages from the database.
	 *
	 * @returns An array of page records from the StudioCMSPageData table.
	 */
	const _getAllPagesBase = withDecoder({
		decoder: Schema.Array(StudioCMSPageData.Select),
		callbackFn: (db) =>
			db((client) =>
				client.selectFrom('StudioCMSPageData').selectAll().orderBy('title', 'asc').execute()
			),
	});

	/**
	 * Fetches a page by its ID.
	 */
	const _getPageByIdFromDB = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSPageData.Select),
		callbackFn: (db, pageId) =>
			db((client) =>
				client
					.selectFrom('StudioCMSPageData')
					.selectAll()
					.where('id', '=', pageId)
					.executeTakeFirst()
			),
	});

	/**
	 * Fetches a page by its slug.
	 */
	const _getPageBySlugFromDB = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSPageData.Select),
		callbackFn: (db, slug) =>
			db((client) =>
				client
					.selectFrom('StudioCMSPageData')
					.selectAll()
					.where('slug', '=', slug)
					.executeTakeFirst()
			),
	});

	/**
	 * Fetches a page by its package ID.
	 */
	const _getPageByPackageFromDB = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSPageData.Select),
		callbackFn: (db, packageId) =>
			db((client) =>
				client
					.selectFrom('StudioCMSPageData')
					.selectAll()
					.where('package', '=', packageId)
					.executeTakeFirst()
			),
	});

	/**
	 * Fetches a folder by its name or ID.
	 */
	const _getFolderByNameOrId = withCodec({
		encoder: Schema.String,
		decoder: StudioCMSPageFolderStructure.Select,
		callbackFn: (db, folderId) =>
			db((client) =>
				client
					.selectFrom('StudioCMSPageFolderStructure')
					.selectAll()
					.where((eb) => eb.or([eb('id', '=', folderId), eb('name', '=', folderId)]))
					.executeTakeFirstOrThrow()
			),
	});

	// ===================================================
	// Helpers
	// ===================================================

	/**
	 * Verifies users by rank.
	 *
	 * @param rank - The rank to verify.
	 * @returns A function that takes users and permissions and returns users with the specified rank.
	 */
	const _verifyRank = (rank: (typeof StudioCMSPermissions.Select)['Type']['rank']) =>
		Effect.fn(
			({
				users,
				permissions,
			}: {
				users: readonly (typeof StudioCMSUsersTable.Select)['Type'][];
				permissions: readonly (typeof StudioCMSPermissions.Select)['Type'][];
			}) => verifyRank(users, permissions, rank)
		);

	/**
	 * Retrieves permissions for users based on a specified rank.
	 *
	 * @param rank - The rank to filter permissions by.
	 * @returns An array of user records with the specified rank.
	 */
	const _getPermissionsByRank = (rank: (typeof StudioCMSPermissions.Select)['Type']['rank']) =>
		Effect.all({
			permissions: _getCurrentPermissions(),
			users: _getUsers(),
		}).pipe(
			Effect.flatMap(_verifyRank(rank)),
			Effect.catch((cause) => new StudioCMSSDKError(cause))
		);

	/**
	 * Combines a rank with its corresponding users.
	 *
	 * @param param0 - A tuple containing a rank and an array of users.
	 * @returns A combined rank record.
	 */
	const _combineRanks = ([rank, users]: readonly [Ranks, SingleRank[]]) =>
		combineRanks(rank, users);

	/**
	 * Processes and verifies users for each rank.
	 *
	 * @param ranks - An array of ranks to be processed.
	 * @returns A function that takes users and permissions and returns an array of tuples containing ranks and their corresponding users.
	 */
	const _processAndVerifyRanks = (ranks: readonly Ranks[]) =>
		Effect.fn(
			({
				users,
				permissions,
			}: {
				users: readonly (typeof StudioCMSUsersTable.Select)['Type'][];
				permissions: readonly (typeof StudioCMSPermissions.Select)['Type'][];
			}): Effect.Effect<[Ranks, SingleRank[]][], StudioCMSSDKError, never> =>
				Effect.forEach(ranks, (rank) =>
					verifyRank(users, permissions, rank).pipe(Effect.map((res) => [rank, res] as const))
				)
		);

	/**
	 * Combines ranks with their corresponding users.
	 *
	 * @returns An array of combined rank records.
	 */
	const _getCombinedRanks = Effect.fn(() =>
		Effect.all({
			permissions: _getCurrentPermissions(),
			users: _getUsers(),
		}).pipe(
			Effect.flatMap(_processAndVerifyRanks(ranks)),
			Effect.flatMap(Effect.forEach(_combineRanks)),
			Effect.map((data) => data.flat()),
			Effect.catch((cause) => new StudioCMSSDKError(cause))
		)
	);

	/**
	 * Filters out the ghost user from a list of users.
	 *
	 * @param users - An array of user records.
	 * @returns An array of user records excluding the ghost user.
	 */
	const _filterOutGhostUser = Effect.fn((users: readonly tsUsersSelect[]) =>
		Effect.succeed(users.filter((user) => user.id !== GhostUserDefaults.id))
	);

	/**
	 * Aggregates all user data excluding the ghost user.
	 *
	 * @returns An array of user data records.
	 */
	const _getAllUsers = Effect.fn(() =>
		_getUsers().pipe(
			Effect.flatMap(_filterOutGhostUser),
			Effect.flatMap(Effect.forEach(collectUserData)),
			Effect.catch((cause) => new StudioCMSSDKError(cause))
		)
	);

	/**
	 * Exposed function to get user by ID with collected data.
	 *
	 * @param userId - The ID of the user to fetch.
	 * @returns The user data record if found, otherwise undefined.
	 */
	const _getUserByIdExposed = Effect.fn((userId: string) =>
		_getUserById(userId).pipe(
			Effect.flatMap((user) => (user ? collectUserData(user) : Effect.succeed(undefined))),
			Effect.catch((cause) => new StudioCMSSDKError(cause))
		)
	);

	/**
	 * Exposed function to get user by username with collected data.
	 *
	 * @param username - The username of the user to fetch.
	 * @returns The user data record if found, otherwise undefined.
	 */
	const _getUserByUsernameExposed = Effect.fn((username: string) =>
		_getUserByUsername(username).pipe(
			Effect.flatMap((user) => (user ? collectUserData(user) : Effect.succeed(undefined))),
			Effect.catch((cause) => new StudioCMSSDKError(cause))
		)
	);

	/**
	 * Exposed function to get user by email with collected data.
	 *
	 * @param email - The email of the user to fetch.
	 * @returns The user data record if found, otherwise undefined.
	 */
	const _getUserByEmailExposed = Effect.fn((email: string) =>
		_getUserByEmail(email).pipe(
			Effect.flatMap((user) => (user ? collectUserData(user) : Effect.succeed(undefined))),
			Effect.catch((cause) => new StudioCMSSDKError(cause))
		)
	);

	/**
	 * Validates pagination input.
	 *
	 * @param paginate - The pagination input to validate.
	 * @returns The validated pagination input or an error.
	 */
	const validatePagination = Effect.fn(function* (paginate: PaginateInput) {
		if (paginate.limit < 0 || paginate.offset < 0) {
			return yield* Effect.fail(
				new StudioCMSSDKError({ message: 'Pagination values must be non-negative' })
			);
		}
		if (paginate.limit === 0) {
			paginate.limit = 10;
		}
		return paginate;
	});

	/**
	 * Filters pages based on draft status.
	 *
	 * @param pages - The array of page data objects to filter.
	 * @param includeDrafts - If `true`, includes draft pages; otherwise, excludes them.
	 * @returns The filtered array of page data objects.
	 */
	const __filterPagesByDraft = Effect.fn(
		(pages: readonly tsPageDataSelect[], includeDrafts: boolean) =>
			Effect.succeed(pages.filter(({ draft }) => includeDrafts || draft !== true))
	);

	/**
	 * Converts a `CombinedPageData` or an array of such objects to a meta-only representation,
	 * removing `defaultContent` and `multiLangContent`.
	 *
	 * @typeParam T - Either a single `CombinedPageData` or an array of them.
	 * @param data - The input object(s) containing page data.
	 * @returns The meta-only representation of the input, preserving all properties except `defaultContent` and `multiLangContent`.
	 */
	function convertCombinedPageDataToMetaOnly<T extends CombinedPageData[] | CombinedPageData>(
		data: T
	): PageDataReturnType<T> {
		if (Array.isArray(data)) {
			return data.map(
				({ defaultContent, multiLangContent, ...data }) => data
			) as PageDataReturnType<T>;
		}
		const { defaultContent: _dump1, multiLangContent: _dump2, ...metaOnlyData } = data;
		return metaOnlyData as unknown as PageDataReturnType<T>;
	}

	/**
	 * Handles pagination for page retrieval.
	 *
	 * @param paginate - Optional pagination parameters including `limit` and `offset`.
	 * @returns An Effect yielding an array of page data records.
	 */
	const __getPagesPossiblyPaginated = (paginate?: PaginateInput) =>
		paginate
			? validatePagination(paginate).pipe(Effect.flatMap(_getAllPagesPaginated))
			: _getAllPagesBase();

	function _getAllPages(
		includeDrafts?: boolean,
		metaOnly?: false,
		paginate?: PaginateInput
	): Effect.Effect<CombinedPageData[], StudioCMSSDKError, never>;

	function _getAllPages(
		includeDrafts?: boolean,
		metaOnly?: true,
		paginate?: PaginateInput
	): Effect.Effect<MetaOnlyPageData[], StudioCMSSDKError, never>;

	/**
	 * Retrieves all pages with optional filtering and pagination.
	 *
	 * @param includeDrafts - If `true`, includes draft pages; otherwise, excludes them.
	 * @param metaOnly - If `true`, returns only meta information about the pages; otherwise, returns full page data.
	 * @param paginate - Optional pagination parameters including `limit` and `offset`.
	 * @returns An array of page data records, either full or meta-only based on the `metaOnly` parameter.
	 */
	function _getAllPages(includeDrafts = false, metaOnly = false, paginate?: PaginateInput) {
		// Execute the page retrieval and processing
		return __getPagesPossiblyPaginated(paginate).pipe(
			Effect.flatMap((pagesRaw) =>
				Effect.all({
					pages: __filterPagesByDraft(pagesRaw, includeDrafts),
					tree: GET.folderTree(),
				})
			),
			Effect.flatMap(({ pages, tree }) =>
				Effect.forEach(pages, (page) =>
					memoize(cacheKeyGetters.page(page.id), collectPageData(page, tree), {
						tags: cacheTags.pages,
					})
				)
			),
			Effect.map((data) => (metaOnly ? convertCombinedPageDataToMetaOnly(data) : data)),
			Effect.catchTags({
				DBCallbackFailure: (cause) =>
					new StudioCMSSDKError({ message: 'Database callback failure', cause }),
				NotFoundError: (cause) => new StudioCMSSDKError({ message: 'Not found error', cause }),
				QueryError: (cause) => new StudioCMSSDKError({ message: 'Query error', cause }),
				QueryParseError: (cause) => new StudioCMSSDKError({ message: 'Query parse error', cause }),
			})
		);
	}

	function _getPageById(
		id: string
	): Effect.Effect<CombinedPageData | undefined, StudioCMSSDKError, never>;
	function _getPageById(
		id: string,
		metaOnly?: boolean
	): Effect.Effect<MetaOnlyPageData | undefined, StudioCMSSDKError, never>;

	/**
	 * Retrieves a page by its ID with optional meta-only data.
	 *
	 * @param id - The ID of the page to fetch.
	 * @param metaOnly - If `true`, returns only meta information about the page; otherwise, returns full page data.
	 * @returns The page data record if found, either full or meta-only based on the `metaOnly` parameter; otherwise, undefined.
	 */
	function _getPageById(id: string, metaOnly = false) {
		return _getPageByIdFromDB(id).pipe(
			Effect.flatMap((page) => (page ? Effect.succeed(page) : Effect.fail(new KillSwitch()))),
			Effect.flatMap((page) =>
				GET.folderTree().pipe(
					Effect.flatMap((tree) =>
						memoize(cacheKeyGetters.page(page.id), collectPageData(page, tree), {
							tags: cacheTags.pages,
						})
					)
				)
			),
			Effect.map((data) => (metaOnly === true ? convertCombinedPageDataToMetaOnly(data) : data)),
			Effect.catchTag('KillSwitch', () => Effect.succeed(undefined))
		) as typeof metaOnly extends true
			? Effect.Effect<MetaOnlyPageData | undefined, StudioCMSSDKError, never>
			: Effect.Effect<CombinedPageData | undefined, StudioCMSSDKError, never>;
	}

	function _getPageBySlug(
		slug: string
	): Effect.Effect<CombinedPageData | undefined, StudioCMSSDKError, never>;
	function _getPageBySlug(
		slug: string,
		metaOnly?: boolean
	): Effect.Effect<MetaOnlyPageData | undefined, StudioCMSSDKError, never>;

	/**
	 * Retrieves a page by its slug with optional meta-only data.
	 *
	 * @param slug - The slug of the page to fetch.
	 * @param metaOnly - If `true`, returns only meta information about the page; otherwise, returns full page data.
	 * @returns The page data record if found, either full or meta-only based on the `metaOnly` parameter; otherwise, undefined.
	 */
	function _getPageBySlug(slug: string, metaOnly = false) {
		return _getPageBySlugFromDB(slug).pipe(
			Effect.flatMap((page) => (page ? Effect.succeed(page) : Effect.fail(new KillSwitch()))),
			Effect.flatMap((page) =>
				GET.folderTree().pipe(
					Effect.flatMap((tree) =>
						memoize(cacheKeyGetters.page(page.id), collectPageData(page, tree), {
							tags: cacheTags.pages,
						})
					)
				)
			),
			Effect.map((data) => (metaOnly === true ? convertCombinedPageDataToMetaOnly(data) : data)),
			Effect.catchTag('KillSwitch', () => Effect.succeed(undefined))
		) as typeof metaOnly extends true
			? Effect.Effect<MetaOnlyPageData | undefined, StudioCMSSDKError, never>
			: Effect.Effect<CombinedPageData | undefined, StudioCMSSDKError, never>;
	}

	function _getPackagesPages(
		packageName: string
	): Effect.Effect<CombinedPageData[], StudioCMSSDKError, never>;
	function _getPackagesPages(
		packageName: string,
		metaOnly?: boolean
	): Effect.Effect<MetaOnlyPageData[], StudioCMSSDKError, never>;

	/**
	 * Retrieves pages associated with a specific package with optional meta-only data.
	 *
	 * @param packageName - The name of the package to fetch pages for.
	 * @param metaOnly - If `true`, returns only meta information about the pages; otherwise, returns full page data.
	 * @returns An array of page data records associated with the specified package, either full or meta-only based on the `metaOnly` parameter.
	 */
	function _getPackagesPages(packageName: string, metaOnly = false) {
		return _getPageByPackageFromDB(packageName).pipe(
			Effect.flatMap((page) => (page ? Effect.succeed(page) : Effect.fail(new KillSwitch()))),
			Effect.flatMap((page) =>
				GET.folderTree().pipe(
					Effect.flatMap((tree) =>
						memoize(cacheKeyGetters.page(page.id), collectPageData(page, tree), {
							tags: cacheTags.pages,
						})
					)
				)
			),
			Effect.map((data) => (metaOnly === true ? convertCombinedPageDataToMetaOnly(data) : data)),
			Effect.catchTag('KillSwitch', () => Effect.succeed([]))
		) as typeof metaOnly extends true
			? Effect.Effect<MetaOnlyPageData[], StudioCMSSDKError, never>
			: Effect.Effect<CombinedPageData[], StudioCMSSDKError, never>;
	}

	function _folderPages(
		idOrName: string,
		includeDrafts?: boolean,
		metaOnly?: false,
		paginate?: PaginateInput
	): Effect.Effect<CombinedPageData[], StudioCMSSDKError, never>;
	function _folderPages(
		idOrName: string,
		includeDrafts?: boolean,
		metaOnly?: true,
		paginate?: PaginateInput
	): Effect.Effect<MetaOnlyPageData[], StudioCMSSDKError, never>;

	/**
	 * Retrieves pages within a specific folder.
	 *
	 * @param idOrName - The ID or name of the folder.
	 * @returns An array of page data records within the specified folder.
	 */
	function _folderPages(
		idOrName: string,
		includeDrafts = false,
		metaOnly = false,
		paginate?: PaginateInput
	) {
		return _getFolderByNameOrId(idOrName).pipe(
			Effect.flatMap(({ id: folderId }) =>
				__getPagesPossiblyPaginated(paginate).pipe(
					Effect.flatMap((pagesRaw) =>
						__filterPagesByDraft(
							pagesRaw.filter((page) => page.parentFolder === folderId),
							includeDrafts
						)
					),
					Effect.flatMap((pages) =>
						Effect.all({
							pages: Effect.succeed(pages),
							tree: GET.folderTree(),
						})
					),
					Effect.flatMap(({ pages, tree }) =>
						Effect.forEach(pages, (page) =>
							memoize(cacheKeyGetters.page(page.id), collectPageData(page, tree), {
								tags: cacheTags.pages,
							})
						)
					),
					Effect.map((data) => (metaOnly ? convertCombinedPageDataToMetaOnly(data) : data))
				)
			)
		) as typeof metaOnly extends true
			? Effect.Effect<MetaOnlyPageData[], StudioCMSSDKError, never>
			: Effect.Effect<CombinedPageData[], StudioCMSSDKError, never>;
	}

	/**
	 * Retrieves the page folder tree structure.
	 *
	 * @param excludeDrafts - If `true`, excludes draft pages from the tree.
	 * @returns The page folder tree structure.
	 */
	const _pageFolderTree = (excludeDrafts = false) =>
		Effect.gen(function* () {
			const includeDrafts = !excludeDrafts;
			const [tree, pages] = yield* Effect.all([GET.folderTree(), _getAllPages(includeDrafts)]);

			for (const page of pages) {
				if (page.parentFolder) {
					yield* addPageToFolderTree(tree, page.parentFolder, {
						id: page.id,
						name: page.title,
						page: true,
						pageData: page,
						children: [],
					});
				} else {
					tree.push({
						id: page.id,
						name: page.title,
						page: true,
						pageData: page,
						children: [],
					});
				}
			}

			return tree;
		});

	const getAllCategories = () =>
		memoize(
			cacheKeyGetters.categories(),
			withDecoder({
				decoder: Schema.Array(StudioCMSPageDataCategories.Select),
				callbackFn: (db) =>
					db((client) => client.selectFrom('StudioCMSPageDataCategories').selectAll().execute()),
			})(),
			{ tags: [...cacheTags.categories, ...cacheTags.taxonomy] }
		).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause)));

	const getCategoryById = Effect.fn((categoryId: number) =>
		memoize(
			cacheKeyGetters.categoryById(categoryId),
			withCodec({
				encoder: Schema.Number,
				decoder: Schema.UndefinedOr(StudioCMSPageDataCategories.Select),
				callbackFn: (db, categoryId) =>
					db((client) =>
						client
							.selectFrom('StudioCMSPageDataCategories')
							.selectAll()
							.where('id', '=', categoryId)
							.executeTakeFirst()
					),
			})(categoryId),
			{ tags: [...cacheTags.categories, ...cacheTags.taxonomy] }
		).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause)))
	);

	const getCategoryBySlug = Effect.fn((slug: string) =>
		memoize(
			cacheKeyGetters.categoryBySlug(slug),
			withCodec({
				encoder: Schema.String,
				decoder: Schema.UndefinedOr(StudioCMSPageDataCategories.Select),
				callbackFn: (db, slug) =>
					db((client) =>
						client
							.selectFrom('StudioCMSPageDataCategories')
							.selectAll()
							.where('slug', '=', slug)
							.executeTakeFirst()
					),
			})(slug),
			{ tags: [...cacheTags.categories, ...cacheTags.taxonomy] }
		).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause)))
	);

	const getAllTags = () =>
		memoize(
			cacheKeyGetters.tags(),
			withDecoder({
				decoder: Schema.Array(StudioCMSPageDataTags.Select),
				callbackFn: (db) =>
					db((client) => client.selectFrom('StudioCMSPageDataTags').selectAll().execute()),
			})(),
			{ tags: [...cacheTags.tags, ...cacheTags.taxonomy] }
		).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause)));

	const getTagById = Effect.fn((tagId: number) =>
		memoize(
			cacheKeyGetters.tagById(tagId),
			withCodec({
				encoder: Schema.Number,
				decoder: Schema.UndefinedOr(StudioCMSPageDataTags.Select),
				callbackFn: (db, tagId) =>
					db((client) =>
						client
							.selectFrom('StudioCMSPageDataTags')
							.selectAll()
							.where('id', '=', tagId)
							.executeTakeFirst()
					),
			})(tagId),
			{ tags: [...cacheTags.tags, ...cacheTags.taxonomy] }
		).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause)))
	);

	const getTagBySlug = Effect.fn((slug: string) =>
		memoize(
			cacheKeyGetters.tagBySlug(slug),
			withCodec({
				encoder: Schema.String,
				decoder: Schema.UndefinedOr(StudioCMSPageDataTags.Select),
				callbackFn: (db, slug) =>
					db((client) =>
						client
							.selectFrom('StudioCMSPageDataTags')
							.selectAll()
							.where('slug', '=', slug)
							.executeTakeFirst()
					),
			})(slug),
			{ tags: [...cacheTags.tags, ...cacheTags.taxonomy] }
		).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause)))
	);

	// ===================================================
	// GET Operations
	// ===================================================

	/**
	 * Aggregated GET operations for the SDK.
	 */
	const GET: GetModule = {
		permissionsLists: {
			all: _getCombinedRanks,
			...ranks.reduce((acc, rank) => {
				acc[`${rank}s`] = () => _getPermissionsByRank(rank);
				return acc;
			}, {} as PartialPermissionList),
		},
		users: {
			all: _getAllUsers,
			byId: _getUserByIdExposed,
			byUsername: _getUserByUsernameExposed,
			byEmail: _getUserByEmailExposed,
		},
		folder: Effect.fn((folderId: string) =>
			memoize(cacheKeyGetters.folder(folderId), _getFolder(folderId), {
				tags: cacheTags.folder,
			}).pipe(Effect.catch((cause) => new StudioCMSSDKError(cause)))
		),
		folderTree: () => buildFolderTree,
		folderList: () =>
			memoize(cacheKeyGetters.folderList(), getAvailableFolders, {
				tags: cacheTags.folderList,
			}),
		siteConfig: sdkSiteConfig.get,
		latestVersion: () => getVersion('studiocms'),
		pages: _getAllPages,
		page: {
			byId: _getPageById,
			bySlug: _getPageBySlug,
		},
		packagePages: _getPackagesPages,
		folderPages: _folderPages,
		pageFolderTree: _pageFolderTree,
		categories: {
			getAll: getAllCategories,
			byId: getCategoryById,
			bySlug: getCategoryBySlug,
		},
		tags: {
			getAll: getAllTags,
			byId: getTagById,
			bySlug: getTagBySlug,
		},
	};

	return GET;
});

/**
 * Service class for the Get module.
 */
export class SDKGetModule extends Context.Service<SDKGetModule, GetModule>()(
	'@withstudiocms/sdk/src/modules/get.SDKGetModule'
) {
	static Make = (
		deps: Layer.Layer<
			SDKUtilModule | SDKConfigModule,
			StudioCMSSDKError,
			DBClientLive | SDKDefaults | CacheService | StorageManagerResolver | Merge
		>
	) => Layer.effect(this, makeGetModuleService).pipe(Layer.provide(deps));
}
