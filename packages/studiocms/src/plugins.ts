/// <reference types="../virtual.d.ts" preserve="true" />

import type { CombinedPageData } from '@withstudiocms/sdk/types';
import type { APIContext } from 'astro';

/* v8 ignore start */
export {
	type AvailableDashboardPages,
	type DashboardPage,
	definePlugin,
	defineStorageManager,
	type FinalDashboardPage,
	type SafePluginListType,
	type SettingsField,
	type StudioCMSPlugin,
	type StudioCMSStorageManager,
} from './schemas/index.js';

export * from './utils/lang-helper.js';

/* v8 ignore stop */

type EndpointSelector = 'onCreate' | 'onEdit' | 'onDelete';

interface StudioCMSAPIContextBase {
	pageData: CombinedPageData;
	AstroCtx: APIContext;
}

interface StudioCMSOnCreateAPIContext extends StudioCMSAPIContextBase {}

interface StudioCMSOnEditAPIContext extends StudioCMSAPIContextBase {
	pluginFields: Record<string, FormDataEntryValue | null>;
}

interface StudioCMSOnDeleteAPIContext extends StudioCMSAPIContextBase {}

type StudioCMSAPIContextOptionMap = {
	onCreate: StudioCMSOnCreateAPIContext;
	onEdit: StudioCMSOnEditAPIContext;
	onDelete: StudioCMSOnDeleteAPIContext;
};

type StudioCMSPluginAPIContext<T extends EndpointSelector> = StudioCMSAPIContextOptionMap[T];

/**
 * Plugin API route handler type.
 *
 * @param context - The context object for the plugin API route.
 * @returns A promise that resolves to a response object.
 */
export type PluginAPIRoute<T extends EndpointSelector> = (
	context: StudioCMSPluginAPIContext<T>
) => Promise<Response>;
