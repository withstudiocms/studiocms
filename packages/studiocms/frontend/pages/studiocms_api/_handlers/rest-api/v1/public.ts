import { SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSRestApiV1Spec } from '@withstudiocms/api-spec';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type {
	CombinedPageData,
	FolderListItem,
	MetaOnlyPageData,
	tsPageDataCategoriesSelect,
	tsPageDataTagsSelect,
} from '@withstudiocms/sdk/types';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { draftMeansFail, isRestApiEnabled, sdkCatchErrors, undefinedMeansFail } from './_shared';

/**
 * Filters categories based on the provided name and parent.
 */
const filterCategories =
	(name?: string, parent?: number) => (categories: readonly tsPageDataCategoriesSelect[]) => {
		let filteredCategories = categories;
		if (name) {
			filteredCategories = filteredCategories.filter((category) => category.name.includes(name));
		}
		if (parent) {
			filteredCategories = filteredCategories.filter((category) => category.parent === parent);
		}
		return filteredCategories;
	};

/**
 * Filters tags based on the provided name.
 */
const filterTags = (name?: string) => (tags: readonly tsPageDataTagsSelect[]) => {
	let filteredTags = tags;
	if (name) {
		filteredTags = filteredTags.filter((tag) => tag.name.includes(name));
	}
	return filteredTags;
};

/**
 * Filters folders based on the provided name and parent.
 */
const filterFolders = (name?: string, parent?: string) => (folders: readonly FolderListItem[]) => {
	let filteredFolders = folders;
	if (name) {
		filteredFolders = filteredFolders.filter((folder) => folder.name.includes(name));
	}
	if (parent) {
		filteredFolders = filteredFolders.filter((folder) => folder.parent === parent);
	}
	return filteredFolders;
};

/**
 * Filters pages based on the provided author, parent folder, slug, and title.
 */
const filterPages =
	({
		author,
		parentFolder,
		slug,
		title,
	}: {
		author?: string;
		parentFolder?: string;
		slug?: string;
		title?: string;
	}) =>
	(pages: readonly CombinedPageData[] | readonly MetaOnlyPageData[]) => {
		let filteredPages = pages;
		if (author) {
			filteredPages = filteredPages.filter((page) => page.authorId === author);
		}
		if (parentFolder) {
			filteredPages = filteredPages.filter((page) => page.parentFolder === parentFolder);
		}
		if (slug) {
			filteredPages = filteredPages.filter((page) => page.slug.includes(slug));
		}
		if (title) {
			filteredPages = filteredPages.filter((page) => page.title.includes(title));
		}
		// This type cast fixes a type mismatch with the return type expected by the handler (SDK return type provides both CombinedPageData and MetaOnlyPageData)
		return filteredPages as readonly CombinedPageData[];
	};

/**
 * Base effect for public handlers, combining the SDK and REST API enablement check.
 */
const basePublicEffect = Effect.all([StudioCMSSDK, isRestApiEnabled]);

/**
 * Public handlers for the REST API.
 */
export const publicHandlers = HttpApiBuilder.group(
	StudioCMSRestApiV1Spec,
	'restV1Public',
	(handlers) =>
		handlers
			.handle('getCategory', ({ params: { id } }) =>
				basePublicEffect.pipe(
					Effect.flatMap(([{ GET }]) => GET.categories.byId(id)),
					Effect.flatMap(undefinedMeansFail('Category not found')),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
			.handle('getCategories', ({ query: { name, parent } }) =>
				basePublicEffect.pipe(
					Effect.flatMap(([{ GET }]) => GET.categories.getAll()),
					Effect.map(filterCategories(name, parent)),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
			.handle('getTag', ({ params: { id } }) =>
				basePublicEffect.pipe(
					Effect.flatMap(([{ GET }]) => GET.tags.byId(id)),
					Effect.flatMap(undefinedMeansFail('Tag not found')),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
			.handle('getTags', ({ query: { name } }) =>
				basePublicEffect.pipe(
					Effect.flatMap(([{ GET }]) => GET.tags.getAll()),
					Effect.map(filterTags(name)),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
			.handle('getFolder', ({ params: { id } }) =>
				basePublicEffect.pipe(
					Effect.flatMap(([{ GET }]) => GET.folder(id)),
					Effect.flatMap(undefinedMeansFail('Folder not found')),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
			.handle('getFolders', ({ query: { name, parent } }) =>
				basePublicEffect.pipe(
					Effect.flatMap(([{ GET }]) => GET.folderList()),
					Effect.map(filterFolders(name, parent)),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
			.handle('getPage', ({ params: { id } }) =>
				basePublicEffect.pipe(
					Effect.flatMap(([{ GET }]) => GET.page.byId(id)),
					Effect.flatMap(undefinedMeansFail('Page not found')),
					Effect.flatMap(draftMeansFail('Page not found')),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
			.handle('getPages', ({ query }) =>
				basePublicEffect.pipe(
					Effect.flatMap(([{ GET }]) => GET.pages()),
					Effect.map(filterPages(query)),
					Effect.provide(SDKCoreLayer),
					Effect.catchTags(sdkCatchErrors)
				)
			)
);
