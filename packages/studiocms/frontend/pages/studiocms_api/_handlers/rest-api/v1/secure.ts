import { Notifications } from 'studiocms:notifier';
import { authKitLive, notifierLive, SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSRestApiV1Spec } from '@withstudiocms/api-spec';
import { CurrentRestAPIUser, type RestAPIUser } from '@withstudiocms/api-spec/middleware';
import {
	APISafeUserFields,
	RestAPIError,
	type RestUsersIndexJSONData,
} from '@withstudiocms/api-spec/rest-api';
import {
	StudioCMSPageData,
	StudioCMSPageDataCategories,
	StudioCMSPageDataTags,
	StudioCMSPageFolderStructure,
} from '@withstudiocms/api-spec/tables';
import { AuthKit } from '@withstudiocms/auth-kit';
import {
	type AvailablePermissionRanks,
	availablePermissionRanks,
} from '@withstudiocms/auth-kit/types';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type { StudioCMSSDKError } from '@withstudiocms/sdk/errors.js';
import type {
	CombinedPageData,
	CombinedUserData,
	DeletionResult,
	tsPageContentSelect,
	tsPageData,
	tsPageDataSelect,
} from '@withstudiocms/sdk/types';
import { Effect, Schema, Struct } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { ValidRanks } from '#consts';
import { isValidEmail } from '#schemas';
import { titleToSlug } from '../../../_utils/clean-title.ts';
import { stringArrayToString } from '../../../_utils/string-array-to-string.ts';
import {
	authKitCatchErrors,
	isRestApiEnabled,
	sdkAndNotifierCatchErrors,
	sdkCatchErrors,
} from './_shared';

/**
 * A mapping of available permission ranks to the ranks they are allowed to access.
 */
const rankCheckList: Record<AvailablePermissionRanks, AvailablePermissionRanks[]> = {
	owner: ['owner'],
	admin: ['owner', 'admin'],
	editor: ['owner', 'admin', 'editor'],
	visitor: ['owner', 'admin', 'editor', 'visitor'],
	unknown: ['owner', 'admin', 'editor', 'visitor', 'unknown'],
};

/**
 * Checks if the current user is authorized to access a required rank.
 */
const isAuthorized = (
	requiredRank: AvailablePermissionRanks
): Effect.Effect<RestAPIUser, RestAPIError, CurrentRestAPIUser> =>
	CurrentRestAPIUser.pipe(
		Effect.flatMap((user) =>
			rankCheckList[requiredRank].includes(user.rank)
				? Effect.succeed(user)
				: Effect.fail(new RestAPIError({ error: 'Insufficient permission' }))
		)
	);

/**
 * Checks if a value is not undefined and returns an effect.
 */
const isNotUndefined =
	(error: string) =>
	<T>(value: T | undefined): Effect.Effect<T, RestAPIError, never> =>
		value !== undefined ? Effect.succeed(value) : Effect.fail(new RestAPIError({ error }));

/**
 * Base effect for creating content, including SDK, notifications, and authorization.
 */
const baseContentEffect = Effect.all([
	StudioCMSSDK,
	Notifications,
	isAuthorized('editor'),
	isRestApiEnabled,
]);

/**
 * Base effect for admin-level content operations.
 */
const adminContentEffect = Effect.all([
	StudioCMSSDK,
	Notifications,
	isAuthorized('admin'),
	isRestApiEnabled,
]);

/**
 * Effect for editor-level GET operations.
 */
const editorGetEffect = Effect.all([StudioCMSSDK, isAuthorized('editor'), isRestApiEnabled]);

/**
 * Effect for admin-level GET operations.
 */
const adminGetEffect = Effect.all([StudioCMSSDK, isAuthorized('admin'), isRestApiEnabled]);

/**
 * Effect for creating a category or tag ID, including SDK and notifications.
 */
const createCategoryTagIdEffect = baseContentEffect.pipe(
	Effect.flatMap(([{ UTIL, POST, GET }, { sendEditorNotification }]) =>
		UTIL.Generators.generateRandomIDNumber(9).pipe(
			Effect.map((id) => ({ POST, GET, sendEditorNotification, id }))
		)
	)
);

/**
 * Checks if the given rank is valid.
 * Fails with a RestAPIError if the rank is invalid.
 */
const isRankValid = (
	rank: AvailablePermissionRanks
): Effect.Effect<AvailablePermissionRanks, RestAPIError, never> =>
	!ValidRanks.has(rank) || rank === 'unknown'
		? Effect.fail(new RestAPIError({ error: 'Invalid rank' }))
		: Effect.succeed(rank);

/**
 * Checks if the caller has the required permission rank.
 * Fails with a RestAPIError if the caller's rank is insufficient.
 */
const doesCallerHavePermission =
	(caller: RestAPIUser) =>
	(targetRank: AvailablePermissionRanks): Effect.Effect<void, RestAPIError, never> =>
		availablePermissionRanks.indexOf(targetRank) >= availablePermissionRanks.indexOf(caller.rank)
			? Effect.fail(new RestAPIError({ error: 'Insufficient permission' }))
			: Effect.void;

/**
 * Creates a password if it is undefined.
 */
const createPasswordIfUndefined = (
	password: string | undefined
): Effect.Effect<string, StudioCMSSDKError, StudioCMSSDK> =>
	password === undefined
		? StudioCMSSDK.pipe(Effect.flatMap((sdk) => sdk.UTIL.Generators.generateRandomPassword(12)))
		: Effect.succeed(password);

/**
 * Validates the password strength.
 * Fails with a RestAPIError if the password is weak.
 */
const validatePassword = (password: string | undefined) =>
	AuthKit.pipe(
		Effect.flatMap(({ Password }) =>
			createPasswordIfUndefined(password).pipe(
				Effect.flatMap(Password.verifyPasswordStrength),
				Effect.flatMap((result) =>
					result !== true
						? Effect.fail(new RestAPIError({ error: result }))
						: Effect.succeed(password as string)
				)
			)
		)
	);

/**
 * Validates the create user fields.
 */
const validateCreateUserFields = (payload: (typeof RestUsersIndexJSONData)['Type']) =>
	Effect.all([
		AuthKit,
		StudioCMSSDK,
		isNotUndefined('Username not provided')(payload.username),
		isNotUndefined('Email not provided')(payload.email),
		isNotUndefined('Display name not provided')(payload.displayname),
		isNotUndefined('Rank not provided')(payload.rank),
	]).pipe(
		Effect.flatMap(([{ User }, sdk, username, email, displayname, rank]) =>
			Effect.all({
				username: User.verifyUsernameInput(username).pipe(
					Effect.flatMap((result) =>
						result !== true
							? Effect.fail(new RestAPIError({ error: result }))
							: Effect.succeed(username)
					)
				),
				email: Effect.succeed(isValidEmail(email)).pipe(
					Effect.flatMap((result) =>
						!result.success
							? Effect.fail(new RestAPIError({ error: result.error.message }))
							: Effect.succeed(result)
					),
					Effect.flatMap((result) =>
						sdk.AUTH.user.searchUsersForUsernameOrEmail(undefined, result.data)
					),
					Effect.flatMap(({ emailSearch, usernameSearch }) =>
						emailSearch.length > 0
							? Effect.fail(new RestAPIError({ error: 'Email already in use' }))
							: usernameSearch.length > 0
								? Effect.fail(new RestAPIError({ error: 'Username already in use' }))
								: Effect.succeed(email)
					)
				),
				displayname: Effect.succeed(displayname),
				rank: isRankValid(rank),
				password: validatePassword(payload.password),
			})
		)
	);

/**
 * Flattens an array of arrays and counts the number of elements with the specified id.
 */
const flattenAndCount =
	(id: number) =>
	<T extends { id: number }>(arrays: T[][]) => {
		return arrays.flat().filter((data) => data.id === id).length;
	};

/**
 * Catches common database errors and maps them to RestAPIError instances.
 */
const catchDBErrors = {
	DBCallbackFailure: () =>
		new RestAPIError({
			error: 'Failed to delete category from the database',
		}),
	NotFoundError: () =>
		new RestAPIError({
			error: 'Category not found',
		}),
	QueryError: () =>
		new RestAPIError({
			error: 'Query error occurred',
		}),
	QueryParseError: () =>
		new RestAPIError({
			error: 'Query parse error occurred',
		}),
};

/**
 * Checks if a category has child categories or pages.
 */
const doesCategoryHaveChildren = (id: number) =>
	StudioCMSSDK.pipe(
		Effect.flatMap((sdk) =>
			Effect.all({
				categories: sdk.dbService
					.withDecoder({
						decoder: Schema.Array(StudioCMSPageDataCategories.Select),
						callbackFn: (client) =>
							client((db) =>
								db
									.selectFrom('StudioCMSPageDataCategories')
									.where('parent', '=', id)
									.selectAll()
									.execute()
							),
					})()
					.pipe(Effect.map((categories) => categories.length)),
				pages: sdk.GET.pages(true, true).pipe(
					Effect.map((data) => data.map(({ categories }) => categories)),
					Effect.map(flattenAndCount(id))
				),
			})
		),
		Effect.flatMap(({ categories, pages }) =>
			categories > 0
				? Effect.fail(new RestAPIError({ error: 'Category has children categories' }))
				: pages > 0
					? Effect.fail(new RestAPIError({ error: 'Category has children pages' }))
					: Effect.void
		),
		Effect.catchTags(catchDBErrors)
	);

/**
 * Checks if a tag has child pages.
 */
const doesTagHaveChildren = (id: number) =>
	StudioCMSSDK.pipe(
		Effect.flatMap((sdk) =>
			Effect.all({
				pages: sdk.GET.pages(true, true).pipe(
					Effect.map((data) => data.map(({ tags }) => tags)),
					Effect.map(flattenAndCount(id))
				),
			})
		),
		Effect.flatMap(({ pages }) =>
			pages > 0 ? Effect.fail(new RestAPIError({ error: 'Tag has children pages' })) : Effect.void
		)
	);

/**
 * Checks if a folder has child folders or pages.
 */
const doesFolderHaveChildren = (id: string) =>
	StudioCMSSDK.pipe(
		Effect.flatMap((sdk) =>
			Effect.all({
				folders: sdk.dbService.withDecoder({
					decoder: Schema.Array(StudioCMSPageFolderStructure.Select),
					callbackFn: (client) =>
						client((db) =>
							db
								.selectFrom('StudioCMSPageFolderStructure')
								.where('parent', '=', id)
								.selectAll()
								.execute()
						),
				})(),
				pages: sdk.dbService.withDecoder({
					decoder: Schema.Array(StudioCMSPageData.Select),
					callbackFn: (client) =>
						client((db) =>
							db
								.selectFrom('StudioCMSPageData')
								.where('parentFolder', '=', id)
								.selectAll()
								.execute()
						),
				})(),
			})
		),
		Effect.flatMap(({ folders, pages }) =>
			folders.length > 0 || pages.length > 0
				? Effect.fail(new RestAPIError({ error: 'Folder has children folders or pages' }))
				: Effect.void
		),
		Effect.catchTags(catchDBErrors)
	);

/**
 * Represents a successful operation result.
 */
const isSuccess = Effect.succeed({ success: true });

/**
 * Handles the result of a deletion operation.
 */
const handleDeletionResult = (res: DeletionResult) =>
	res.status === 'error'
		? Effect.fail(
				new RestAPIError({
					error: res.message,
				})
			)
		: Effect.succeed(res);

/**
 * Remaps all users to include a rank property derived from permissionsData.
 */
const remapAllUsers = (allUsers: CombinedUserData[]) =>
	allUsers.map(
		({ avatar, createdAt, email, id, name, permissionsData, updatedAt, url, username }) => ({
			avatar,
			createdAt,
			email,
			id,
			name,
			rank: permissionsData?.rank ?? 'unknown',
			updatedAt,
			url,
			username,
		})
	);

/**
 * Updates a category with the given ID and data.
 */
const updateCategory =
	(id: number) => (data: Partial<typeof StudioCMSPageDataCategories.Select.Type>) =>
		StudioCMSSDK.pipe(
			Effect.flatMap((sdk) =>
				sdk.dbService.withCodec({
					encoder: StudioCMSPageDataCategories.Select.mapFields(Struct.map(Schema.optional)),
					decoder: StudioCMSPageDataCategories.Select,
					callbackFn: (db, data) =>
						db((client) =>
							client.transaction().execute(async (trx) => {
								await trx
									.updateTable('StudioCMSPageDataCategories')
									.set(data)
									.where('id', '=', id)
									.executeTakeFirstOrThrow();

								return await trx
									.selectFrom('StudioCMSPageDataCategories')
									.selectAll()
									.where('id', '=', id)
									.executeTakeFirstOrThrow();
							})
						),
				})(data)
			),
			Effect.catchTags(catchDBErrors)
		);

/**
 * Updates a tag with the given ID and data.
 */
const updateTag = (id: number) => (data: Partial<typeof StudioCMSPageDataTags.Select.Type>) =>
	StudioCMSSDK.pipe(
		Effect.flatMap((sdk) =>
			sdk.dbService.withCodec({
				encoder: StudioCMSPageDataTags.Select.mapFields(Struct.map(Schema.optional)),
				decoder: StudioCMSPageDataTags.Select,
				callbackFn: (db, data) =>
					db((client) =>
						client.transaction().execute(async (trx) => {
							await trx
								.updateTable('StudioCMSPageDataTags')
								.set(data)
								.where('id', '=', id)
								.executeTakeFirstOrThrow();

							return await trx
								.selectFrom('StudioCMSPageDataTags')
								.selectAll()
								.where('id', '=', id)
								.executeTakeFirstOrThrow();
						})
					),
			})(data)
		),
		Effect.catchTags(catchDBErrors)
	);

/**
 * Validates a payload entry for required fields.
 */
const validatePayloadEntry = (
	entry: string | undefined | null,
	error: string
): Effect.Effect<string, RestAPIError, never> =>
	entry && entry.trim() !== '' ? Effect.succeed(entry) : Effect.fail(new RestAPIError({ error }));

/**
 * Validates the custom background entry if the background is set to custom.
 */
const validateCustomBackground = (
	entry: string | undefined | null,
	background: string | undefined
): Effect.Effect<string | null | undefined, RestAPIError, never> =>
	background === 'custom'
		? validatePayloadEntry(
				entry,
				'Invalid form data, loginPageCustomImage is required when loginPageBackground is set to custom'
			)
		: Effect.succeed(entry);

/**
 * Retrieves metadata for a given page ID.
 */
const getMetaData = (input: string) =>
	StudioCMSSDK.pipe(
		Effect.flatMap((sdk) =>
			sdk.dbService.withDecoder({
				decoder: StudioCMSPageData.Select,
				callbackFn: (query) =>
					query((db) =>
						db
							.selectFrom('StudioCMSPageData')
							.selectAll()
							.where('id', '=', input)
							.executeTakeFirstOrThrow()
					),
			})()
		),
		Effect.catchTags(catchDBErrors)
	);

/**
 * Tracks the differences between the start and updated content and metadata for a page.
 */
const trackDiff = (
	userData: RestAPIUser,
	id: string,
	defaultContent: CombinedPageData['defaultContent'],
	content: CombinedPageData['defaultContent'],
	startMetaData: tsPageDataSelect,
	updatedMetaData: tsPageDataSelect
) =>
	StudioCMSSDK.pipe(
		Effect.flatMap((sdk) =>
			sdk.GET.siteConfig().pipe(
				Effect.flatMap(isNotUndefined('Site config not found')),
				Effect.map(({ data: { enableDiffs, diffPerPage } }) => ({
					enableDiffs,
					diffPerPage: diffPerPage ?? 10,
				})),
				Effect.flatMap(({ enableDiffs, diffPerPage }) =>
					enableDiffs
						? sdk.diffTracking
								.insert(
									userData.userId,
									id,
									{
										content: {
											start: defaultContent?.content || '',
											end: content?.content || '',
										},
										metaData: { start: startMetaData, end: updatedMetaData },
									},
									diffPerPage
								)
								.pipe(Effect.andThen(Effect.void))
						: Effect.void
				)
			)
		)
	);
/**
 * A group of secure handlers for the StudioCMS REST API.
 */
export const secureHandlers = HttpApiBuilder.group(StudioCMSRestApiV1Spec, 'restV1', (handlers) =>
	handlers
		.handle('createCategory', ({ payload }) =>
			createCategoryTagIdEffect.pipe(
				Effect.flatMap(({ id, POST, GET, sendEditorNotification }) =>
					POST.databaseEntry.categories({ id, ...payload }).pipe(
						Effect.flatMap(({ id }) => GET.categories.byId(id)),
						Effect.flatMap(isNotUndefined('Category not found')),
						Effect.tap(({ name }) => sendEditorNotification('new_category', name))
					)
				),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('createTag', ({ payload }) =>
			createCategoryTagIdEffect.pipe(
				Effect.flatMap(({ id, POST, GET, sendEditorNotification }) =>
					POST.databaseEntry.tags({ id, ...payload }).pipe(
						Effect.flatMap(({ id }) => GET.tags.byId(id)),
						Effect.flatMap(isNotUndefined('Tag not found')),
						Effect.tap(({ name }) => sendEditorNotification('new_tag', name))
					)
				),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('createFolder', ({ payload }) =>
			baseContentEffect.pipe(
				Effect.flatMap(([{ POST, UPDATE }, { sendEditorNotification }]) =>
					Effect.succeed(crypto.randomUUID()).pipe(
						Effect.map((id) => ({ id, ...payload })),
						Effect.flatMap(POST.databaseEntry.folder),
						Effect.tap(() => Effect.all([UPDATE.folderList, UPDATE.folderTree])),
						Effect.tap(({ name }) => sendEditorNotification('new_folder', name))
					)
				),
				Effect.map(({ id }) => ({ message: `Folder created successfully with id: ${id}` })),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('createPage', ({ payload }) =>
			Effect.all([
				StudioCMSSDK,
				Notifications,
				isAuthorized('editor'),
				isNotUndefined('Page data is required')(payload.data),
				isNotUndefined('Page title is required in page data')(payload.data?.title),
				isNotUndefined('Page content is required in page data')(payload.content),
				Effect.succeed(crypto.randomUUID()),
				Effect.succeed(new Date().toISOString()),
				isRestApiEnabled,
			]).pipe(
				Effect.flatMap(
					([
						{ POST },
						{ sendEditorNotification },
						{ userId },
						{
							title: _,
							slug,
							description,
							categories,
							tags,
							contributorIds,
							augments,
							id: __,
							authorId: ___,
							updatedAt: ____,
							publishedAt: _____,
							contentLang: _______,
							...restPageData
						},
						title,
						{ id: ______, contentLang: ________, ...contentData },
						dataId,
						NOW,
					]) =>
						POST.databaseEntry
							.pages(
								{
									id: dataId,
									title,
									slug: slug || titleToSlug(title),
									description: description || '',
									authorId: userId,
									updatedAt: NOW,
									publishedAt: NOW,
									categories: stringArrayToString(categories || []),
									tags: stringArrayToString(tags || []),
									contributorIds: stringArrayToString(contributorIds || []),
									augments: stringArrayToString(augments || []),
									contentLang: 'default',
									...restPageData,
								} as tsPageData['Insert']['Type'],
								{
									contentLang: 'default',
									...contentData,
								} as tsPageContentSelect
							)
							.pipe(Effect.tap(() => sendEditorNotification('new_page', title)))
				),
				Effect.map((newPageEntry) => ({
					message: `Page created successfully with id: ${newPageEntry.pageData.id}`,
				})),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('createUser', ({ payload }) =>
			Effect.all([
				StudioCMSSDK,
				Notifications,
				AuthKit,
				validateCreateUserFields(payload),
				isAuthorized('admin'),
				isRestApiEnabled,
			]).pipe(
				Effect.flatMap(
					([
						{ UPDATE },
						{ sendAdminNotification },
						{ User },
						{ displayname, username, email, password, rank },
						adminData,
					]) =>
						doesCallerHavePermission(adminData)(rank).pipe(
							Effect.andThen(User.createLocalUser(displayname, username, email, password)),
							Effect.tap((newUser) => UPDATE.permissions({ user: newUser.id, rank })),
							Effect.tap((newUser) => sendAdminNotification('new_user', newUser.username))
						)
				),
				Effect.map(APISafeUserFields.make),
				Effect.provide([SDKCoreLayer, notifierLive, authKitLive]),
				Effect.catchTags({
					...sdkAndNotifierCatchErrors,
					...authKitCatchErrors,
				})
			)
		)
		.handle('deleteCategory', ({ params: { id } }) =>
			baseContentEffect.pipe(
				Effect.flatMap(([{ GET, DELETE }, notifier]) =>
					GET.categories.byId(id).pipe(
						Effect.flatMap(isNotUndefined('Category not found')),
						Effect.tap(() => doesCategoryHaveChildren(id)),
						Effect.tap(({ name }) => notifier.sendEditorNotification('delete_category', name)),
						Effect.andThen(DELETE.categories(id))
					)
				),
				Effect.andThen(isSuccess),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('deleteTag', ({ params: { id } }) =>
			baseContentEffect.pipe(
				Effect.flatMap(([{ GET, DELETE }, notifier]) =>
					GET.tags.byId(id).pipe(
						Effect.flatMap(isNotUndefined('Tag not found')),
						Effect.tap(() => doesTagHaveChildren(id)),
						Effect.tap(({ name }) => notifier.sendEditorNotification('delete_tag', name)),
						Effect.andThen(DELETE.tags(id))
					)
				),
				Effect.andThen(isSuccess),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('deleteFolder', ({ params: { id } }) =>
			baseContentEffect.pipe(
				Effect.flatMap(([{ GET, DELETE, UPDATE }, notifier]) =>
					GET.folder(id).pipe(
						Effect.flatMap(isNotUndefined('Folder not found')),
						Effect.tap(() => doesFolderHaveChildren(id)),
						Effect.tap(({ name }) => notifier.sendEditorNotification('folder_deleted', name)),
						Effect.andThen(DELETE.folder(id)),
						Effect.andThen(Effect.all([UPDATE.folderList, UPDATE.folderTree]))
					)
				),
				Effect.andThen(isSuccess),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('deletePage', ({ params: { id }, payload: { slug } }) =>
			adminContentEffect.pipe(
				Effect.flatMap(([{ GET, DELETE, CLEAR }, { sendEditorNotification }]) =>
					GET.page.byId(id).pipe(
						Effect.flatMap(isNotUndefined('Page not found')),
						Effect.tap(({ slug: pageSlug }) =>
							pageSlug !== slug
								? Effect.fail(new RestAPIError({ error: 'Slug mismatch' }))
								: Effect.void
						),
						Effect.tap(({ title }) =>
							DELETE.page(id).pipe(
								Effect.andThen(
									Effect.all([CLEAR.page.byId(id), sendEditorNotification('page_deleted', title)])
								)
							)
						)
					)
				),
				Effect.andThen(Effect.succeed({ message: 'Page deleted successfully' })),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('deleteUser', ({ params: { id } }) =>
			adminContentEffect.pipe(
				Effect.flatMap(([{ GET, DELETE }, { sendAdminNotification }, adminData]) =>
					(adminData.userId === id
						? Effect.fail(new RestAPIError({ error: 'Cannot delete yourself' }))
						: Effect.void
					).pipe(
						Effect.andThen(GET.users.byId(id)),
						Effect.flatMap(isNotUndefined('User not found')),
						Effect.flatMap(({ username, permissionsData }) =>
							Effect.succeed(permissionsData?.rank ?? 'unknown').pipe(
								Effect.flatMap(doesCallerHavePermission(adminData)),
								Effect.andThen(DELETE.user(id)),
								Effect.flatMap(handleDeletionResult),
								Effect.tap(() => sendAdminNotification('user_deleted', username))
							)
						)
					)
				),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)

		.handle('getCategory', ({ params: { id } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) => sdk.GET.categories.byId(id)),
				Effect.flatMap(isNotUndefined('Category not found')),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getCategories', ({ query: { name, parent } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) => sdk.GET.categories.getAll()),
				Effect.map((categories) =>
					categories.filter((category) => {
						if (name && !category.name.includes(name)) return false;
						if (parent && category.parent !== parent) return false;
						return true;
					})
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getTag', ({ params: { id } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) => sdk.GET.tags.byId(id)),
				Effect.flatMap(isNotUndefined('Tag not found')),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getTags', ({ query: { name } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) => sdk.GET.tags.getAll()),
				Effect.map((tags) =>
					tags.filter((tag) => {
						if (name && !tag.name.includes(name)) return false;
						return true;
					})
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getFolder', ({ params: { id } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) => sdk.GET.folder(id)),
				Effect.flatMap(isNotUndefined('Folder not found')),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getFolders', ({ query: { name, parent } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) => sdk.GET.folderList()),
				Effect.map((folders) =>
					folders.filter((folder) => {
						if (name && !folder.name.includes(name)) return false;
						if (parent && folder.parent !== parent) return false;
						return true;
					})
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getPage', ({ params: { id } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) => sdk.GET.page.byId(id)),
				Effect.flatMap(isNotUndefined('Page not found')),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getPages', ({ query: { author, draft, parentFolder, published, slug, title } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) => sdk.GET.pages(true)),
				Effect.map((pages) => pages as CombinedPageData[]),
				Effect.map((pages) =>
					pages.filter((page) => {
						if (author && page.authorId !== author) return false;
						if (draft !== undefined && page.draft !== draft) return false;
						if (parentFolder && page.parentFolder !== parentFolder) return false;
						if (published !== undefined && page.draft === published) return false;
						if (slug && page.slug !== slug) return false;
						if (title && !page.title.includes(title)) return false;
						return true;
					})
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getUser', ({ params: { id } }) =>
			adminGetEffect.pipe(
				Effect.flatMap(([{ GET }, adminData]) =>
					GET.users.byId(id).pipe(
						Effect.flatMap(isNotUndefined('User not found')),
						Effect.flatMap(
							({ avatar, createdAt, email, id, name, updatedAt, url, username, permissionsData }) =>
								Effect.succeed(
									permissionsData?.rank ?? ('unknown' as AvailablePermissionRanks)
								).pipe(
									Effect.tap(doesCallerHavePermission(adminData)),
									Effect.map((rank) => ({
										avatar,
										createdAt,
										email,
										id,
										name,
										updatedAt,
										url,
										username,
										rank,
									}))
								)
						)
					)
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getUsers', ({ query: { name, rank, username } }) =>
			adminGetEffect.pipe(
				Effect.flatMap(([{ GET }, adminData]) =>
					GET.users.all().pipe(
						Effect.map(remapAllUsers),
						Effect.map((users) =>
							users.filter(({ rank: candidateRank }) => {
								const loggedInUserRank = availablePermissionRanks.indexOf(adminData.rank);
								const candidateRankIndex = availablePermissionRanks.indexOf(candidateRank);
								return candidateRankIndex < loggedInUserRank;
							})
						),
						Effect.map((users) =>
							users.filter(
								({ name: userName, rank: userRank, username: userUsername }) =>
									(!name || userName.toLowerCase().includes(name.toLowerCase())) &&
									(!rank || userRank === rank) &&
									(!username || userUsername.toLowerCase().includes(username.toLowerCase()))
							)
						)
					)
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getPageHistoryEntry', ({ params: { id, diffId } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) => sdk.diffTracking.get.single(diffId)),
				Effect.flatMap(isNotUndefined('Page History Entry not found')),
				Effect.flatMap((entry) =>
					entry.pageId !== id
						? Effect.fail(new RestAPIError({ error: 'Page ID mismatch' }))
						: Effect.succeed(entry)
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getPageHistory', ({ params: { id }, query: { limit: rawLimit } }) =>
			editorGetEffect.pipe(
				Effect.flatMap(([sdk]) =>
					sdk.GET.page.byId(id).pipe(
						Effect.flatMap(isNotUndefined('Page not found')),
						Effect.andThen(
							Effect.succeed(rawLimit && rawLimit > 0 ? Math.min(rawLimit, 100) : undefined)
						),
						Effect.flatMap((limit) =>
							limit
								? sdk.diffTracking.get.byPageId.latest(id, limit)
								: sdk.diffTracking.get.byPageId.all(id)
						)
					)
				),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('getSettings', () =>
			Effect.all([StudioCMSSDK, isAuthorized('owner'), isRestApiEnabled]).pipe(
				Effect.flatMap(([sdk]) => sdk.GET.siteConfig()),
				Effect.flatMap(isNotUndefined('Settings not found')),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
		.handle('updateCategory', ({ params: { id }, payload }) =>
			Effect.all([Notifications, isAuthorized('editor'), isRestApiEnabled]).pipe(
				Effect.flatMap(([notifier]) =>
					payload.id && payload.id !== id
						? Effect.fail(new RestAPIError({ error: 'Category ID mismatch' }))
						: payload.parent && payload.parent === id
							? Effect.fail(new RestAPIError({ error: 'Category cannot be its own parent' }))
							: updateCategory(id)(payload).pipe(
									Effect.tap(({ name }) => notifier.sendEditorNotification('update_category', name))
								)
				),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('updateTag', ({ params: { id }, payload }) =>
			Effect.all([Notifications, isAuthorized('editor'), isRestApiEnabled]).pipe(
				Effect.flatMap(([notifier]) =>
					payload.id && payload.id !== id
						? Effect.fail(new RestAPIError({ error: 'Tag ID mismatch' }))
						: updateTag(id)(payload).pipe(
								Effect.tap(({ name }) => notifier.sendEditorNotification('update_tag', name))
							)
				),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('updateFolder', ({ params: { id }, payload: { folderName, parentFolder } }) =>
			Effect.all([StudioCMSSDK, Notifications, isAuthorized('editor'), isRestApiEnabled]).pipe(
				Effect.flatMap(([{ GET, UPDATE }, { sendEditorNotification }]) =>
					parentFolder && parentFolder === id
						? Effect.fail(new RestAPIError({ error: 'Folder cannot be its own parent' }))
						: GET.folder(id).pipe(
								Effect.flatMap(isNotUndefined('Folder not found')),
								Effect.andThen(UPDATE.folder({ id, name: folderName, parent: parentFolder })),
								Effect.flatMap(({ name }) => sendEditorNotification('folder_updated', name)),
								Effect.andThen(Effect.all([UPDATE.folderList, UPDATE.folderTree]))
							)
				),
				Effect.andThen(Effect.succeed({ message: 'Folder updated successfully' })),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('updatePage', ({ params: { id }, payload }) =>
			Effect.all([
				StudioCMSSDK,
				Notifications,
				isAuthorized('editor'),
				isNotUndefined('Page data is required')(payload.data),
				isNotUndefined('Page content is required')(payload.content),
				Effect.succeed(new Date().toISOString()),
				isRestApiEnabled,
			]).pipe(
				Effect.flatMap(
					([sdk, notifier, adminData, data, { contentId, content: incomingContent }, NOW]) =>
						sdk.GET.page.byId(id).pipe(
							Effect.tap(() =>
								data.id !== id
									? Effect.fail(new RestAPIError({ error: 'Page ID mismatch' }))
									: Effect.void
							),
							Effect.flatMap(isNotUndefined('Page not found')),
							Effect.map(({ authorId, contributorIds, defaultContent, ...currentPageData }) => {
								const ContributorIds = contributorIds || [];
								if (!ContributorIds.includes(adminData.userId)) {
									ContributorIds.push(adminData.userId);
								}
								return {
									authorId: authorId ?? adminData.userId ?? '',
									contributorIds: ContributorIds,
									defaultContent: defaultContent,
									currentPageData,
								};
							}),
							Effect.flatMap(({ authorId, contributorIds, defaultContent, currentPageData }) =>
								Effect.succeed({
									...(data as tsPageDataSelect),
									authorId: authorId,
									contributorIds: stringArrayToString(contributorIds),
									updatedAt: NOW,
									publishedAt:
										currentPageData.draft && data.draft === false
											? NOW
											: currentPageData.publishedAt?.toISOString() || NOW,
									categories: stringArrayToString(data.categories || []),
									tags: stringArrayToString(data.tags || []),
									augments: stringArrayToString(data.augments || []),
									contentLang: 'default',
								} as tsPageData['Update']['Type']).pipe(
									Effect.flatMap((dataToUpdate) =>
										getMetaData(id).pipe(
											Effect.flatMap((startMetaData) =>
												sdk.UPDATE.page
													.byId(id, {
														pageData: dataToUpdate,
														pageContent: {
															// biome-ignore lint/style/noNonNullAssertion: contentId is guaranteed to be defined
															id: contentId!,
															contentId: id,
															content: incomingContent ?? '',
															contentLang: 'default',
														},
													})
													.pipe(
														Effect.flatMap(isNotUndefined('Failed to update page')),
														Effect.flatMap(({ defaultContent: newContent }) =>
															getMetaData(id).pipe(
																Effect.flatMap((updatedMetaData) =>
																	trackDiff(
																		adminData,
																		id,
																		defaultContent,
																		newContent,
																		startMetaData,
																		updatedMetaData
																	)
																)
															)
														),
														Effect.andThen(
															notifier.sendEditorNotification(
																'page_updated',
																data.title || startMetaData.title || ''
															)
														),
														Effect.andThen(Effect.succeed({ message: 'Page updated successfully' }))
													)
											)
										)
									)
								)
							)
						)
				),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle('updateUser', ({ params: { id }, payload: { rank: rawRank } }) =>
			Effect.all([
				StudioCMSSDK,
				Notifications,
				isAuthorized('admin'),
				isRankValid(rawRank),
				isRestApiEnabled,
			]).pipe(
				Effect.flatMap(
					([{ GET, UPDATE }, { sendAdminNotification, sendUserNotification }, adminData, rank]) =>
						GET.users.byId(id).pipe(
							Effect.flatMap(isNotUndefined('User not found')),
							Effect.flatMap(({ permissionsData }) =>
								Effect.succeed(
									permissionsData?.rank ?? ('unknown' as AvailablePermissionRanks)
								).pipe(Effect.flatMap(doesCallerHavePermission(adminData)))
							),
							Effect.andThen(Effect.succeed(rank)),
							Effect.flatMap(doesCallerHavePermission(adminData)),
							Effect.andThen(UPDATE.permissions({ user: id, rank })),
							Effect.andThen(GET.users.byId(id)),
							Effect.flatMap(isNotUndefined('User not found')),
							Effect.tap(({ id: userId, username }) =>
								Effect.all([
									sendUserNotification('account_updated', userId),
									sendAdminNotification('user_updated', username),
								])
							)
						)
				),
				Effect.map(APISafeUserFields.make),
				Effect.provide([SDKCoreLayer, notifierLive]),
				Effect.catchTags(sdkAndNotifierCatchErrors)
			)
		)
		.handle(
			'updateSettings',
			({
				payload: {
					title: rawTitle,
					description: rawDescription,
					loginPageBackground: rawLoginPageBackground,
					loginPageCustomImage: rawLoginPageCustomImage,
					...payload
				},
			}) =>
				Effect.all([
					StudioCMSSDK,
					validatePayloadEntry(rawTitle, 'Title is required'),
					validatePayloadEntry(rawDescription, 'Description is required'),
					validatePayloadEntry(rawLoginPageBackground, 'Login page background is required'),
					validateCustomBackground(rawLoginPageCustomImage, rawLoginPageBackground),
					isAuthorized('owner'),
				]).pipe(
					Effect.flatMap(
						([{ UPDATE }, title, description, loginPageBackground, loginPageCustomImage]) =>
							UPDATE.siteConfig({
								title,
								description,
								loginPageBackground,
								loginPageCustomImage,
								...payload,
							})
					),
					Effect.andThen(Effect.succeed({ message: 'Settings updated successfully' })),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
		)
);
