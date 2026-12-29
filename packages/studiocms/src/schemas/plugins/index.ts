import { Struct } from 'effect';
import * as Schema from 'effect/Schema';
import type { StudioCMSPluginHooks, StudioCMSStorageManagerPluginHooks } from './hooks/index.js';
import { FrontendNavigationLinksSchema, PageTypesSchema, SettingsPageSchema } from './shared.js';

export * from './hooks/index.js';

export type {
	AvailableDashboardPages,
	DashboardPage,
	FinalDashboardPage,
	SettingsField,
	StudioCMSColorwaySchema,
} from './shared.js';

/**
 * Safe Plugin List Item Schema for validating plugin information without including potentially unsafe or complex properties such as render functions or integration loggers. This schema focuses on validating basic plugin metadata and configuration pages, ensuring that the essential information about the plugin is correctly structured while omitting properties that may require more complex validation or could pose security risks if not handled properly.
 */
export const SafePluginListItemSchema = Schema.Struct({
	identifier: Schema.String,
	name: Schema.String,
	settingsPage: SettingsPageSchema,
	frontendNavigationLinks: FrontendNavigationLinksSchema,
	pageTypes: PageTypesSchema,
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Safe Plugin List Schema for validating an array of plugins, where each plugin is validated against the SafePluginListItemSchema. This schema ensures that the list of plugins provided to the StudioCMS system adheres to the expected structure and contains valid metadata and configuration pages for each plugin, while excluding properties that may require more complex validation or could pose security risks if not handled properly.
 */
export const SafePluginListSchema = Schema.mutable(Schema.Array(SafePluginListItemSchema));

/**
 * Interface representing the structure of the base StudioCMS plugin configuration, including essential metadata such as identifier, name, and dependencies on other plugins.
 */
export interface StudioCMSPluginBase {
	identifier: string;
	name: string;
	requires?: string[];
}

/**
 * Interface representing the structure of a StudioCMS plugin, extending the base plugin interface to include the specific hooks implemented by the plugin.
 */
export interface StudioCMSPlugin extends StudioCMSPluginBase {
	hooks: StudioCMSPluginHooks;
}

/**
 * Type definition for the encoded form of the StudioCMS plugin base schema, representing the validated and encoded structure of the basic plugin configuration.
 */
export interface StudioCMSStorageManager extends StudioCMSPluginBase {
	hooks: StudioCMSStorageManagerPluginHooks;
}

/**
 * Type definition for the encoded form of the StudioCMS storage manager plugin schema, representing the validated and encoded structure of the storage manager plugin configuration.
 */
export const StudioCMSPluginSchema = Schema.declare((input: unknown): input is StudioCMSPlugin => {
	return (
		typeof input === 'object' &&
		input !== null &&
		'identifier' in input &&
		typeof (input as StudioCMSPlugin).identifier === 'string' &&
		'name' in input &&
		typeof (input as StudioCMSPlugin).name === 'string' &&
		(!('requires' in input) ||
			(Array.isArray((input as StudioCMSPlugin).requires) &&
				// biome-ignore lint/style/noNonNullAssertion: We have already checked that 'requires' is an array, so the non-null assertion is safe.
				(input as StudioCMSPlugin).requires!.every((r: unknown) => typeof r === 'string'))) &&
		'hooks' in input &&
		typeof (input as StudioCMSPlugin).hooks === 'object'
	);
});

/**
 * Type definition for the encoded form of the StudioCMS plugin schema, representing the validated and encoded structure of the plugin configuration.
 */
export type StudioCMSPluginDef = typeof StudioCMSPluginSchema.Encoded;

/**
 * Schema for validating the structure of the StudioCMS storage manager plugin configuration, including metadata such as identifier, name, dependencies on other plugins, and the specific hooks related to storage management that the plugin implements. This schema extends the base plugin schema to include storage manager-specific hooks, ensuring that any implementation of a storage manager plugin adheres to the expected structure and provides necessary functionality for managing storage within the StudioCMS system while maintaining compatibility with the overall system.
 */
export const StudioCMSStorageManagerSchema = Schema.declare(
	(input: unknown): input is StudioCMSStorageManager => {
		return (
			typeof input === 'object' &&
			input !== null &&
			'identifier' in input &&
			typeof (input as StudioCMSStorageManager).identifier === 'string' &&
			'name' in input &&
			typeof (input as StudioCMSStorageManager).name === 'string' &&
			(!('requires' in input) ||
				(Array.isArray((input as StudioCMSStorageManager).requires) &&
					// biome-ignore lint/style/noNonNullAssertion: We have already checked that 'requires' is an array, so the non-null assertion is safe.
					(input as StudioCMSStorageManager).requires!.every(
						(r: unknown) => typeof r === 'string'
					))) &&
			'hooks' in input &&
			typeof (input as StudioCMSStorageManager).hooks === 'object'
		);
	}
);

/**
 * Type definition for the encoded form of the StudioCMS storage manager plugin schema, representing the validated and encoded structure of the storage manager plugin configuration.
 */
export type StudioCMSStorageManagerDef = typeof StudioCMSStorageManagerSchema.Encoded;

/**
 * Type definition for the parameters of a given plugin hook, allowing for the extraction of the expected parameters for a specific hook function that plugins can implement to integrate with various aspects of the StudioCMS system. This type definition ensures that any implementation of a plugin hook adheres to the expected structure and provides necessary functionality for integrating with the StudioCMS system while maintaining compatibility and security.
 *
 * @template Hook - The specific hook for which to extract parameters, defined as a key of the StudioCMSPlugin's hooks.
 * @template Fn - The type of the hook function, inferred from the StudioCMSPlugin's hooks based on the provided Hook key.
 */
export type PluginHookParameters<
	Hook extends keyof StudioCMSPlugin['hooks'],
	Fn = StudioCMSPlugin['hooks'][Hook],
	// biome-ignore lint/suspicious/noExplicitAny: This is a valid use case for explicit any.
> = Fn extends (...args: any) => any ? Parameters<Fn>[0] : never;

/**
 * Type definition for the parameters of a given storage manager plugin hook, allowing for the extraction of the expected parameters for a specific storage manager hook function that plugins can implement to integrate with the storage management aspect of the StudioCMS system. This type definition ensures that any implementation of a storage manager plugin hook adheres to the expected structure and provides necessary functionality for integrating with the storage management system while maintaining compatibility and security.
 *
 * @template Hook - The specific storage manager hook for which to extract parameters, defined as a key of the StudioCMSStorageManagerPlugin's hooks.
 * @template Fn - The type of the hook function, inferred from the StudioCMSStorageManagerPlugin's hooks based on the provided Hook key.
 */
export type StorageManagerHookParameters<
	Hook extends keyof StudioCMSStorageManager['hooks'],
	Fn = StudioCMSStorageManager['hooks'][Hook],
	// biome-ignore lint/suspicious/noExplicitAny: This is a valid use case for explicit any.
> = Fn extends (...args: any) => any ? Parameters<Fn>[0] : never;

export type SafePluginListItemType = typeof SafePluginListItemSchema.Type;
export type SafePluginListType = typeof SafePluginListSchema.Type;

/**
 * Defines a plugin for StudioCMS.
 *
 * @param options - The configuration options for the plugin.
 * @returns The plugin configuration.
 */
export function definePlugin(options: StudioCMSPlugin): StudioCMSPlugin {
	return options;
}

/**
 * Defines a storage manager plugin for StudioCMS.
 *
 * @param options - The configuration options for the storage manager plugin.
 * @returns The storage manager plugin configuration.
 */
export function defineStorageManager(options: StudioCMSStorageManager): StudioCMSStorageManager {
	return options;
}

/**
 * Extra properties for image service functions, including alt text, width, and height.
 */
export type ImageServiceExtraProps = {
	alt: string;
	width: number;
	height: number;
};

/**
 * Defines the type for an image service function in StudioCMS, which takes a source URL and extra properties (alt text, width, and height) and returns a string or a promise that resolves to a string.
 */
export type StudioCMSImageService = (
	src: string,
	props: ImageServiceExtraProps
) => string | Promise<string>;
