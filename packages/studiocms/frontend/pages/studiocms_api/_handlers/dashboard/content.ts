import { Notifications } from 'studiocms:notifier';
import plugins from 'studiocms:plugins';
import { apiEndpoints } from 'studiocms:plugins/endpoints';
import { notifierLive, SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError } from '@withstudiocms/api-spec/dashboard';
import type { LocalsSessionData } from '@withstudiocms/api-spec/middleware';
import { StudioCMSPageData, StudioCMSPageFolderStructure } from '@withstudiocms/api-spec/tables';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type { CombinedPageData, tsPageData, tsPageDataSelect } from '@withstudiocms/sdk/types';
import { Effect, Schema } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { AstroAPIContext } from 'effectify/astro';
import type { PluginAPIRoute } from '#plugins';
import { titleToSlug } from '../../_utils/clean-title';
import { stringArrayToString } from '../../_utils/string-array-to-string';
import {
	isAuthorized,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	isNotUndefined,
	sdkCatchErrors,
	verifyEmailCatchErrors,
} from './_shared';

/**
 * Represents the API endpoints for a page type.
 */
type ApiEndpoints = {
	onCreate?: PluginAPIRoute<'onCreate'> | null;
	onEdit?: PluginAPIRoute<'onEdit'> | null;
	onDelete?: PluginAPIRoute<'onDelete'> | null;
};

/**
 * Represents the output structure of a page type.
 */
type PageTypeOutput = {
	identifier: string;
	label: string;
	description?: string | undefined;
	pageContentComponent?: string | undefined;
	apiEndpoint?: string;
	apiEndpoints?: ApiEndpoints | undefined;
};

/**
 * Checks if the given folder is not its own parent.
 * Fails with a DashboardAPIError if the folder is its own parent.
 */
const isNotOwnParent = (
	parentFolder: string | null,
	id: string
): Effect.Effect<void, DashboardAPIError, never> =>
	parentFolder && parentFolder === id
		? Effect.fail(
				new DashboardAPIError({
					error: 'Cannot set folder as its own parent',
				})
			)
		: Effect.void;

/**
 * Checks if the given folder has any child folders or pages.
 * Fails with a DashboardAPIError if the folder has children.
 */
const doesFolderHaveChildren = (id: string) =>
	StudioCMSSDK.pipe(
		Effect.flatMap(({ dbService }) =>
			Effect.all({
				folders: dbService.withDecoder({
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
				pages: dbService.withDecoder({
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
		Effect.map(({ folders, pages }) => folders.length > 0 || pages.length > 0),
		Effect.flatMap((hasChildren) =>
			hasChildren
				? Effect.fail(
						new DashboardAPIError({
							error: 'Folder cannot be deleted because it has child folders or pages',
						})
					)
				: Effect.void
		),
		Effect.catchTags({
			NotFoundError: () =>
				new DashboardAPIError({
					error: 'Folder not found',
				}),
			DBCallbackFailure: () =>
				new DashboardAPIError({
					error: 'Database callback failure occurred',
				}),
			QueryError: () =>
				new DashboardAPIError({
					error: 'Query error occurred',
				}),
			QueryParseError: () =>
				new DashboardAPIError({
					error: 'Query parse error occurred',
				}),
		})
	);

/**
 * Generates page type options from the available plugins and API endpoints.
 */
const pageTypeOptions = plugins.flatMap(({ pageTypes }) => {
	const pageTypeOutput: PageTypeOutput[] = [];
	if (!pageTypes) return pageTypeOutput;
	for (const pageType of pageTypes) {
		pageTypeOutput.push({
			...pageType,
			apiEndpoints: apiEndpoints.find((endpoint) => endpoint.identifier === pageType.identifier),
		});
	}
	return pageTypeOutput;
});

/**
 * Retrieves the API endpoint for a given page type and action.
 */
const getPageTypeEndpoints = <T extends 'onCreate' | 'onEdit' | 'onDelete'>(
	pkg: string | undefined,
	type: T
) => {
	const currentPageType = pageTypeOptions.find((pageType) => pageType.identifier === pkg);
	if (!currentPageType) return Effect.succeed(undefined);
	return Effect.succeed(currentPageType.apiEndpoints?.[type]);
};

/**
 * Runs the 'onCreate' page type endpoint for a given package.
 */
const runCreatePageTypeEndpoint = (pkg: string | undefined) => (pageData: CombinedPageData) =>
	AstroAPIContext.pipe(
		Effect.flatMap((AstroCtx) =>
			getPageTypeEndpoints(pkg, 'onCreate').pipe(
				Effect.flatMap((endpoint) =>
					endpoint
						? Effect.tryPromise({
								try: () => endpoint({ AstroCtx, pageData }),
								catch: () =>
									new DashboardAPIError({
										error: 'Page type endpoint execution failed',
									}),
							}).pipe(Effect.andThen(Effect.void))
						: Effect.void
				)
			)
		)
	);

/**
 * Runs the 'onEdit' page type endpoint for a given package.
 */
const runUpdatePageTypeEndpoint =
	(pkg: string | undefined, pluginFields: Record<string, FormDataEntryValue | null>) =>
	(pageData: CombinedPageData) =>
		AstroAPIContext.pipe(
			Effect.flatMap((AstroCtx) =>
				getPageTypeEndpoints(pkg, 'onEdit').pipe(
					Effect.flatMap((endpoint) =>
						endpoint
							? Effect.tryPromise({
									try: () => endpoint({ AstroCtx, pageData, pluginFields }),
									catch: () =>
										new DashboardAPIError({
											error: 'Page type endpoint execution failed',
										}),
								}).pipe(Effect.andThen(Effect.void))
							: Effect.void
					)
				)
			)
		);

/**
 * Runs the 'onDelete' page type endpoint for a given package.
 */
const runDeletePageTypeEndpoint = (pkg: string | undefined) => (pageData: CombinedPageData) =>
	AstroAPIContext.pipe(
		Effect.flatMap((AstroCtx) =>
			getPageTypeEndpoints(pkg, 'onDelete').pipe(
				Effect.flatMap((endpoint) =>
					endpoint
						? Effect.tryPromise({
								try: () => endpoint({ AstroCtx, pageData }),
								catch: () =>
									new DashboardAPIError({
										error: 'Page type endpoint execution failed',
									}),
							}).pipe(Effect.andThen(Effect.void))
						: Effect.void
				)
			)
		)
	);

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
		Effect.catchTags({
			DBCallbackFailure: () =>
				new DashboardAPIError({
					error: 'Database callback failed',
				}),
			NotFoundError: () =>
				new DashboardAPIError({
					error: 'Page not found',
				}),
			QueryError: () =>
				new DashboardAPIError({
					error: 'Query error occurred',
				}),
			QueryParseError: () =>
				new DashboardAPIError({
					error: 'Query parse error occurred',
				}),
		})
	);

/**
 * Tracks the differences between the start and updated content and metadata for a page.
 */
const trackDiff = (
	userData: LocalsSessionData,
	id: string,
	defaultContent: CombinedPageData['defaultContent'],
	content: CombinedPageData['defaultContent'],
	startMetaData: tsPageDataSelect,
	updatedMetaData: tsPageDataSelect
) =>
	Effect.all([StudioCMSSDK, AstroAPIContext]).pipe(
		Effect.flatMap(([sdk, ctx]) =>
			Effect.succeed(ctx.locals.StudioCMS.siteConfig.data).pipe(
				Effect.map(({ enableDiffs, diffPerPage }) => ({
					enableDiffs,
					diffPerPage: diffPerPage ?? 10,
				})),
				Effect.flatMap(({ enableDiffs, diffPerPage }) =>
					enableDiffs
						? sdk.diffTracking
								.insert(
									// biome-ignore lint/style/noNonNullAssertion: this is a valid use case for non-null assertion
									userData.user!.id,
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
 * Validates the delete type for content deletion.
 */
const isDeleteTypeValid = (
	type: 'content' | 'data' | 'both'
): Effect.Effect<void, DashboardAPIError, never> =>
	['content', 'data', 'both'].includes(type)
		? Effect.void
		: Effect.fail(new DashboardAPIError({ error: 'Invalid delete type' }));

/**
 * Content handlers for the StudioCMS dashboard API.
 */
export const contentHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'content',
	(handlers) =>
		handlers
			.handle('createFolder', ({ payload: { folderName, parentFolder } }) =>
				Effect.all([
					StudioCMSSDK,
					Notifications,
					isAuthorized('isAdmin'),
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([{ POST, UPDATE }, { sendEditorNotification }]) =>
						Effect.all([
							POST.folder({
								id: crypto.randomUUID(),
								name: folderName,
								parent: parentFolder || null,
							}),
							UPDATE.folderList,
							UPDATE.folderTree,
							sendEditorNotification('new_folder', folderName),
						])
					),
					Effect.andThen(Effect.succeed({ message: 'Folder created successfully' })),
					Effect.provide([SDKCoreLayer, notifierLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
						TemplateEngineError: () =>
							new DashboardAPIError({
								error: 'Template engine error occurred',
							}),
					})
				)
			)
			.handle('updateFolder', ({ payload: { id, folderName, parentFolder } }) =>
				Effect.all([
					StudioCMSSDK,
					Notifications,
					isAuthorized('isEditor'),
					isNotOwnParent(parentFolder, id),
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([{ UPDATE }, { sendEditorNotification }]) =>
						Effect.all([
							UPDATE.folder({
								id,
								name: folderName,
								parent: parentFolder || null,
							}),
							UPDATE.folderList,
							UPDATE.folderTree,
							sendEditorNotification('folder_updated', folderName),
						])
					),
					Effect.andThen(Effect.succeed({ message: 'Folder updated successfully' })),
					Effect.provide([SDKCoreLayer, notifierLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
						TemplateEngineError: () =>
							new DashboardAPIError({
								error: 'Template engine error occurred',
							}),
					})
				)
			)
			.handle('deleteFolder', ({ payload }) =>
				Effect.all([
					StudioCMSSDK,
					Notifications,
					isAuthorized('isAdmin'),
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([{ GET, DELETE, UPDATE }, { sendEditorNotification }]) =>
						GET.folder(payload.id).pipe(
							Effect.flatMap(isNotUndefined('Folder not found')),
							Effect.flatMap(({ id, name }) =>
								doesFolderHaveChildren(id).pipe(
									Effect.andThen(
										Effect.all([
											DELETE.folder(id),
											UPDATE.folderList,
											UPDATE.folderTree,
											sendEditorNotification('folder_deleted', name),
										])
									)
								)
							)
						)
					),
					Effect.andThen(Effect.succeed({ message: 'Folder deleted successfully' })),
					Effect.provide([SDKCoreLayer, notifierLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
						TemplateEngineError: () =>
							new DashboardAPIError({
								error: 'Template engine error occurred',
							}),
					})
				)
			)
			.handle(
				'createPage',
				({
					payload: {
						title: rawTitle,
						slug,
						description,
						categories,
						tags,
						augments,
						contributorIds,
						updatedAt: ___updatedAt,
						...rest
					},
				}) =>
					Effect.all([
						StudioCMSSDK,
						Notifications,
						isAuthorized('isEditor'),
						Effect.succeed(crypto.randomUUID()),
						isNotUndefined('Page title is required')(rawTitle),
						Effect.succeed(new Date().toISOString()),
						isDashboardApiEnabled,
						isDashboardInDemoMode,
					]).pipe(
						Effect.flatMap(
							([{ POST, CLEAR }, { sendEditorNotification }, userData, newPageId, title, NOW]) =>
								POST.page({
									pageData: {
										...(rest as unknown as Pick<tsPageDataSelect, keyof typeof rest>),
										id: newPageId,
										title,
										slug: slug || titleToSlug(title),
										description: description || '',
										authorId: userData.user?.id || '',
										updatedAt: NOW,
										publishedAt: NOW,
										categories: stringArrayToString(categories || []),
										tags: stringArrayToString(tags || []),
										augments: stringArrayToString(augments || []),
										contributorIds: stringArrayToString(contributorIds || []),
										contentLang: 'default',
									},
									pageContent: {
										content: '',
										contentLang: 'default',
									},
								}).pipe(
									Effect.flatMap(isNotUndefined('Failed to create page')),
									Effect.tap(runCreatePageTypeEndpoint(rest.package)),
									Effect.flatMap((newData) => sendEditorNotification('new_page', newData.title)),
									Effect.andThen(CLEAR.pages),
									Effect.andThen(Effect.succeed({ message: 'Page created successfully' }))
								)
						),
						Effect.provide([SDKCoreLayer, notifierLive]),
						Effect.catchTags({
							...sdkCatchErrors,
							...verifyEmailCatchErrors,
							TemplateEngineError: () =>
								new DashboardAPIError({
									error: 'Template engine error occurred',
								}),
						})
					)
			)
			.handle(
				'updatePage',
				({ payload: { contentId, content: incomingContent, pluginFields, ...data } }) =>
					Effect.all([
						StudioCMSSDK,
						Notifications,
						isAuthorized('isEditor'),
						Effect.succeed(new Date().toISOString()),
						isDashboardApiEnabled,
						isDashboardInDemoMode,
					]).pipe(
						Effect.flatMap(([sdk, notifier, userData, NOW]) =>
							sdk.GET.page.byId(data.id).pipe(
								Effect.flatMap(isNotUndefined('Failed to fetch page by ID')),
								Effect.map(({ authorId, contributorIds, defaultContent, ...currentPageData }) => {
									const ContributorIds = contributorIds || [];
									// biome-ignore lint/style/noNonNullAssertion: this is a valid use case for non-null assertion
									if (!ContributorIds.includes(userData.user!.id)) {
										// biome-ignore lint/style/noNonNullAssertion: this is a valid use case for non-null assertion
										ContributorIds.push(userData.user!.id);
									}
									return {
										authorId: authorId ?? userData.user?.id ?? '',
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
											getMetaData(data.id).pipe(
												Effect.flatMap((startMetaData) =>
													sdk.UPDATE.page
														.byId(data.id, {
															pageData: dataToUpdate,
															pageContent: {
																id: contentId,
																contentId: data.id,
																content: incomingContent,
																contentLang: 'default',
															},
														})
														.pipe(
															Effect.flatMap(isNotUndefined('Failed to update page')),
															Effect.tap(runUpdatePageTypeEndpoint(data.package, pluginFields)),
															Effect.flatMap(({ defaultContent: newContent }) =>
																getMetaData(data.id).pipe(
																	Effect.flatMap((updatedMetaData) =>
																		trackDiff(
																			userData,
																			data.id,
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
															Effect.andThen(
																Effect.succeed({ message: 'Page updated successfully' })
															)
														)
												)
											)
										)
									)
								)
							)
						),
						Effect.provide([SDKCoreLayer, notifierLive]),
						Effect.catchTags({
							...sdkCatchErrors,
							...verifyEmailCatchErrors,
							TemplateEngineError: () =>
								new DashboardAPIError({
									error: 'Template engine error occurred',
								}),
						})
					)
			)
			.handle('deletePage', ({ payload: { id, slug: rawSlug } }) =>
				Effect.all([
					StudioCMSSDK,
					Notifications,
					isNotUndefined('Slug is required')(rawSlug),
					isAuthorized('isAdmin'),
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([sdk, notifier, slug]) =>
						sdk.GET.page.byId(id).pipe(
							Effect.flatMap(isNotUndefined('Failed to get page by ID')),
							Effect.flatMap((page) =>
								page.slug !== slug
									? Effect.fail(new DashboardAPIError({ error: 'Slug mismatch' }))
									: Effect.succeed(page)
							),
							Effect.flatMap((data) =>
								sdk.DELETE.page(id).pipe(
									Effect.andThen(runDeletePageTypeEndpoint(data.package)(data)),
									Effect.andThen(sdk.CLEAR.pages),
									Effect.andThen(notifier.sendEditorNotification('page_deleted', data.title))
								)
							)
						)
					),
					Effect.andThen(Effect.succeed({ message: 'Page deleted successfully' })),
					Effect.provide([SDKCoreLayer, notifierLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
						TemplateEngineError: () =>
							new DashboardAPIError({
								error: 'Template engine error occurred',
							}),
					})
				)
			)
			.handle('revertToDiff', ({ payload: { id, type } }) =>
				Effect.all([
					StudioCMSSDK,
					Notifications,
					isAuthorized('isEditor'),
					isDeleteTypeValid(type),
					isDashboardApiEnabled,
					isDashboardInDemoMode,
				]).pipe(
					Effect.flatMap(([sdk, notifier]) =>
						sdk.diffTracking.revertToDiff(id, type).pipe(
							Effect.flatMap(({ pageMetaData }) =>
								Effect.all([
									sdk.CLEAR.pages,
									notifier.sendEditorNotification('page_updated', pageMetaData.end.title || ''),
								])
							),
							Effect.andThen(Effect.succeed({ message: 'Reverted to diff successfully' }))
						)
					),
					Effect.provide([SDKCoreLayer, notifierLive]),
					Effect.catchTags({
						...sdkCatchErrors,
						...verifyEmailCatchErrors,
						TemplateEngineError: () =>
							new DashboardAPIError({
								error: 'Template engine error occurred',
							}),
					})
				)
			)
);
