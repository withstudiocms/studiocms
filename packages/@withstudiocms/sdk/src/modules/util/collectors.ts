import { Context, Effect, Layer, Schema } from 'effect';
import { DBClientLive, StorageManagerResolver } from '../../context';
import { StudioCMSSDKError } from '../../errors';
import { resolveStorageManagerUrls } from '../../lib/storage-manager';
import {
	StudioCMSOAuthAccounts,
	StudioCMSPageContent,
	StudioCMSPageDataCategories,
	StudioCMSPageDataTags,
	StudioCMSPermissions,
	StudioCMSUsersTable,
} from '../../tables';
import type {
	CombinedPageData,
	CombinedUserData,
	FolderNode,
	MetaOnlyPageData,
	PageDataReturnType,
	tsPageDataCategoriesSelect,
	tsPageDataSelect,
	tsPageDataTagsSelect,
	tsUsersSelect,
} from '../../types';
import { SDKFolderTree } from './folderTree';
import { SDKParsers } from './parsers';
import { slugify } from './slugify';

/**
 * Utility function to handle errors in collector functions.
 *
 * @param _try - The function to execute that may throw an error.
 * @returns An effect that either yields the result of the function or a CollectorError.
 */
export const useCollectorError = <T>(_try: () => T) =>
	Effect.try({
		try: _try,
		catch: (error) => new StudioCMSSDKError({ cause: error }),
	});

/**
 * Interface defining the structure of the collectors module.
 *
 * This interface specifies the various collector functions available, including:
 * - collectCategories: Collects category data based on input IDs.
 * - collectTags: Collects tag data based on input IDs.
 * - collectPageData: Collects detailed page data, either full or meta-only.
 * - collectUserData: Collects user data based on input user object.
 */
export interface CollectorsModules {
	/**
	 * Collect categories by their IDs.
	 *
	 * @param categoryIds - Array of category IDs to collect.
	 * @returns Collected categories.
	 */
	collectCategories: (
		input: readonly number[]
	) => Effect.Effect<readonly tsPageDataCategoriesSelect[], StudioCMSSDKError, never>;
	/**
	 * Collect tags by their IDs.
	 *
	 * @param tagIds - Array of tag IDs to collect.
	 * @returns Collected tags.
	 */
	collectTags: (
		input: readonly number[]
	) => Effect.Effect<readonly tsPageDataTagsSelect[], StudioCMSSDKError, never>;
	/**
	 * Collects and assembles comprehensive page data including categories, tags, contributors, and URL route.
	 *
	 * @param page - The page data selection object.
	 * @param tree - The folder tree structure.
	 * @param metaOnly - Flag indicating whether to return only metadata.
	 * @returns An effect that yields the assembled page data or a CollectorError.
	 */
	collectPageData: {
		(
			page: tsPageDataSelect,
			tree: FolderNode[]
		): Effect.Effect<CombinedPageData, StudioCMSSDKError, never>;
		(
			page: tsPageDataSelect,
			tree: FolderNode[],
			metaOnly: boolean
		): Effect.Effect<MetaOnlyPageData, StudioCMSSDKError, never>;
	};
	/**
	 * Collects and assembles comprehensive user data including OAuth accounts and permissions.
	 *
	 * @param user - The user data selection object.
	 * @returns An effect that yields the assembled user data or a CollectorError.
	 */
	collectUserData: (
		user: tsUsersSelect
	) => Effect.Effect<CombinedUserData, StudioCMSSDKError, never>;
}

const makeSdkCollectorServiceEffect = Effect.gen(function* () {
	const { withCodec } = yield* DBClientLive;

	const [{ findNodesAlongPathToId }, { parseIdNumberArray, parseIdStringArray }, smResolver] =
		yield* Effect.all([SDKFolderTree, SDKParsers, StorageManagerResolver]);

	const resolveUrls = resolveStorageManagerUrls(smResolver);

	// =================================================
	// Database query helpers
	// =================================================

	/**
	 * Internal helper to get user data by ID.
	 *
	 * @param id - The user ID.
	 * @returns The user data.
	 */
	const _getUserData = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSUsersTable.Select),
		callbackFn: (query, id) =>
			query((db) =>
				db.selectFrom('StudioCMSUsersTable').selectAll().where('id', '=', id).executeTakeFirst()
			),
	});

	/**
	 * Internal helper to get page content by page ID.
	 *
	 * @param id - The page ID.
	 * @returns The page content data.
	 */
	const _getPageContent = withCodec({
		encoder: Schema.String,
		decoder: Schema.Array(StudioCMSPageContent.Select),
		callbackFn: (query, id) =>
			query((db) =>
				db.selectFrom('StudioCMSPageContent').selectAll().where('contentId', '=', id).execute()
			),
	});

	/**
	 * Internal helper to get OAuth account data by user ID.
	 *
	 * @param id - The user ID.
	 * @returns The OAuth account data.
	 */
	const _getOAuthAccountData = withCodec({
		encoder: Schema.String,
		decoder: Schema.Array(StudioCMSOAuthAccounts.Select),
		callbackFn: (query, id) =>
			query((db) =>
				db.selectFrom('StudioCMSOAuthAccounts').selectAll().where('userId', '=', id).execute()
			),
	});

	/**
	 * Internal helper to get user permissions data by user ID.
	 *
	 * @param id - The user ID.
	 * @returns The user permissions data.
	 */
	const _getUserPermissionsData = withCodec({
		encoder: Schema.String,
		decoder: Schema.UndefinedOr(StudioCMSPermissions.Select),
		callbackFn: (query, id) =>
			query((db) =>
				db.selectFrom('StudioCMSPermissions').selectAll().where('user', '=', id).executeTakeFirst()
			),
	});

	// =================================================
	// Utility functions
	// =================================================

	/**
	 * Transforms the collected page data to include only metadata.
	 *
	 * @param data - The page data to transform.
	 * @returns A promise that resolves to the transformed page data.
	 * @throws {UnknownException} If an error occurs during transformation.
	 */
	const _transformPageDataToMetaOnly = <T extends CombinedPageData[] | CombinedPageData>(
		data: T
	): Effect.Effect<PageDataReturnType<T>, StudioCMSSDKError, never> =>
		useCollectorError(() => {
			if (Array.isArray(data)) {
				return data.map(
					({ defaultContent, multiLangContent, ...rest }) => rest
				) as PageDataReturnType<T>;
			}
			const {
				defaultContent: _dump1,
				multiLangContent: _dump2,
				...rest
			} = data as CombinedPageData;
			return rest as PageDataReturnType<T>;
		});

	/**
	 * Internal helper to collect contributor data by their IDs.
	 *
	 * @param ids - An array of contributor IDs.
	 * @returns An effect that yields an array of contributor user data.
	 */
	const _collectContributorData = Effect.fn((ids: readonly string[]) =>
		Effect.all(ids.map((id) => _getUserData(id))).pipe(
			Effect.map((results) => results.filter((user): user is NonNullable<typeof user> => !!user))
		)
	);

	// =================================================
	// Main collectors
	// =================================================

	const collectCategories = withCodec({
		encoder: Schema.Array(Schema.Number),
		decoder: Schema.Array(StudioCMSPageDataCategories.Select),
		callbackFn: (db, ids) =>
			db((c) =>
				c.selectFrom('StudioCMSPageDataCategories').selectAll().where('id', 'in', ids).execute()
			),
	});

	const collectTags = withCodec({
		encoder: Schema.Array(Schema.Number),
		decoder: Schema.Array(StudioCMSPageDataTags.Select),
		callbackFn: (db, ids) =>
			db((c) => c.selectFrom('StudioCMSPageDataTags').selectAll().where('id', 'in', ids).execute()),
	});

	function collectPageData(
		page: tsPageDataSelect,
		tree: FolderNode[]
	): Effect.Effect<CombinedPageData, StudioCMSSDKError, never>;
	function collectPageData(
		page: tsPageDataSelect,
		tree: FolderNode[],
		metaOnly: boolean
	): Effect.Effect<MetaOnlyPageData, StudioCMSSDKError, never>;

	function collectPageData(page: tsPageDataSelect, tree: FolderNode[], metaOnly = false) {
		return Effect.gen(function* () {
			const [categories, tags, contributorsData, authorData] = yield* Effect.all([
				parseIdNumberArray(page.categories || []).pipe(
					Effect.flatMap((ids) => (ids.length ? collectCategories(ids) : Effect.succeed([])))
				),
				parseIdNumberArray(page.tags || []).pipe(
					Effect.flatMap((ids) => (ids.length ? collectTags(ids) : Effect.succeed([])))
				),
				parseIdStringArray(page.contributorIds || []).pipe(
					Effect.flatMap((ids) => (ids.length ? _collectContributorData(ids) : Effect.succeed([])))
				),
				_getUserData(page.authorId),
			]);

			let multiLangContent: readonly (typeof StudioCMSPageContent)['Select']['Type'][] = [];
			if (!metaOnly) {
				multiLangContent = yield* _getPageContent(page.id);
			}

			const defaultContent = multiLangContent?.find(
				(content) => content.contentLang === page.contentLang
			);

			const safeSlug = page.slug === 'index' ? '/' : slugify(page.slug);

			let urlRoute = safeSlug.startsWith('/') ? safeSlug : `/${safeSlug}`;

			if (page.parentFolder) {
				const urlParts = yield* findNodesAlongPathToId(tree, page.parentFolder);
				const folderPath = urlParts.map(({ name }) => slugify(name)).join('/');
				urlRoute =
					folderPath.length > 0
						? `/${folderPath}${safeSlug === '/' ? '' : `/${safeSlug}`}`
						: safeSlug;
			}

			let authorDataTyped: Omit<tsUsersSelect, 'email' | 'password'> | undefined;

			if (authorData) {
				const { email, password, ...rest } = authorData;
				// Exclude sensitive fields
				authorDataTyped = {
					...rest,
				};
			}

			let contributorsDataTyped: Omit<tsUsersSelect, 'email' | 'password'>[] | undefined;

			if (contributorsData) {
				contributorsDataTyped = contributorsData.map(({ email, password, ...rest }) => ({
					...rest,
				}));
			}

			const returnData = yield* resolveUrls(
				{
					...page,
					urlRoute,
					categories,
					tags,
					authorData: authorDataTyped,
					contributorsData: contributorsDataTyped,
					multiLangContent,
					defaultContent,
				} as CombinedPageData,
				['heroImage']
			);

			if (!returnData) {
				return yield* new StudioCMSSDKError({
					cause: 'Unknown error occurred while resolving storage manager URL',
				});
			}

			if (metaOnly) {
				return yield* _transformPageDataToMetaOnly(returnData);
			}

			return returnData;
		}).pipe(
			Effect.catchTags({
				DBCallbackFailure: (cause) =>
					new StudioCMSSDKError({ message: 'Database callback failure', cause }),
				NotFoundError: (cause) => new StudioCMSSDKError({ message: 'Not found error', cause }),
				QueryError: (cause) => new StudioCMSSDKError({ message: 'Query error', cause }),
				QueryParseError: (cause) => new StudioCMSSDKError({ message: 'Query parse error', cause }),
			})
		);
	}

	const collectUserData = Effect.fn((user: tsUsersSelect) =>
		Effect.all([_getOAuthAccountData(user.id), _getUserPermissionsData(user.id)]).pipe(
			Effect.map(
				([oAuthData, permissionsData]) =>
					({
						...user,
						oAuthData,
						permissionsData,
					}) as CombinedUserData
			)
		)
	);

	return {
		collectCategories: (input: readonly number[]) =>
			collectCategories(input).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error }))
			),
		collectTags: (input: readonly number[]) =>
			collectTags(input).pipe(Effect.catch((error) => new StudioCMSSDKError({ cause: error }))),
		collectPageData: (page: tsPageDataSelect, tree: FolderNode[]) =>
			collectPageData(page, tree).pipe(
				Effect.catch((error) => new StudioCMSSDKError({ cause: error }))
			),
		collectUserData: (user: tsUsersSelect) =>
			collectUserData(user).pipe(Effect.catch((error) => new StudioCMSSDKError({ cause: error }))),
	};
});

/**
 * SDK Collectors Service
 */
export class SDKCollectors extends Context.Service<SDKCollectors, CollectorsModules>()(
	'@withstudiocms/sdk/src/modules/util/collectors.SDKCollectors'
) {
	/**
	 * Creates the SDK Collectors service layer.
	 */
	static Make = (): Layer.Layer<
		SDKCollectors,
		never,
		DBClientLive | StorageManagerResolver | SDKFolderTree | SDKParsers
	> => Layer.effect(SDKCollectors, makeSdkCollectorServiceEffect);
}
