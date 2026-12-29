import { SDKCoreLayer } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type { CombinedPageData, FolderListItem, MetaOnlyPageData } from '@withstudiocms/sdk/types';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { isAuthorized, isDashboardApiEnabled, sdkCatchErrors } from './_shared';

/**
 * Search Item type for the searchList handler response.
 */
type SearchItem = {
	id: string;
	name: string;
	slug?: string;
	type: 'folder' | 'page';
	isDraft?: boolean | null;
};

/**
 * Convert a list of folders to search items.
 */
const foldersToSearchItems = (folders: FolderListItem[]): SearchItem[] =>
	folders.map(({ id, name }) => ({ id, name, type: 'folder' }));

/**
 * Convert a list of pages to search items.
 */
const pagesToSearchItems = (pages: MetaOnlyPageData[] | CombinedPageData[]): SearchItem[] =>
	pages.map(({ id, title, slug, draft }) => ({
		id,
		name: title,
		slug,
		isDraft: draft,
		type: 'page',
	}));

/**
 * Merge multiple lists of search items into a single list.
 */
const mergeLists = (lists: [folders: SearchItem[], pages: SearchItem[]]): SearchItem[] =>
	lists.flat();

/**
 * Search handlers for the dashboard API.
 */
export const searchHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'search',
	(handlers) =>
		handlers.handle('searchList', () =>
			Effect.all([StudioCMSSDK, isDashboardApiEnabled, isAuthorized('isEditor')]).pipe(
				Effect.flatMap(([{ GET }]) =>
					Effect.all([
						GET.folderList().pipe(Effect.map(foldersToSearchItems)),
						GET.pages(true).pipe(Effect.map(pagesToSearchItems)),
					])
				),
				Effect.map(mergeLists),
				Effect.provide(SDKCoreLayer),
				Effect.catchTags(sdkCatchErrors)
			)
		)
);
