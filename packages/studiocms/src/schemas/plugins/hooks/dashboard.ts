import { Schema, Struct } from 'effect';
import { FunctionSchema } from 'effectify/schemas';
import { PluginTranslationsSchema } from '../i18n';
import { DashboardPageSchema, GridItemInputSchema, SettingsPageSchema } from '../shared';
import { type BaseHook, BaseHookSchema, makeHookSchema } from './_base';

/**
 * Post Processor Schema for validating the structure of post-processors that plugins can implement to modify the rendered content within the StudioCMS system.
 *
 * - id: A unique identifier for the post-processor, allowing it to be referenced and applied to the rendered content.
 * - postProcessor: A string with the path to the post-processor module, which should export a function that takes the rendered content as input and returns the modified content. This allows plugins to implement custom logic for modifying the rendered output, such as adding additional HTML, transforming the content in specific ways, or integrating with other systems to enhance the rendering process.
 */

/**
 * Represents an array of dashboard pages, allowing for multiple pages to be added to the StudioCMS dashboard through plugins.
 */
export const dashboardPagesArray = Schema.mutable(Schema.Array(DashboardPageSchema));

/**
 * Schema for setting the dashboard configuration.
 */
export const SetDashboardSchema = Schema.Struct({
	translations: PluginTranslationsSchema,
	dashboardGridItems: Schema.optional(Schema.mutable(Schema.Array(GridItemInputSchema))),
	dashboardPages: Schema.optional(
		Schema.Struct({
			user: Schema.optional(dashboardPagesArray),
			admin: Schema.optional(dashboardPagesArray),
		}).mapFields(Struct.map(Schema.mutableKey))
	),
	settingsPage: SettingsPageSchema,
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the dashboard configuration.
 */
export type SetDashboard = typeof SetDashboardSchema.Type;

/**
 * Schema for augmenting the dashboard configuration.
 */
export const AugmentSchema = Schema.Struct({
	scripts: Schema.optional(Schema.mutable(Schema.Array(Schema.String))),
	components: Schema.optional(Schema.Record(Schema.String, Schema.mutableKey(Schema.String))),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the augment dashboard configuration.
 */
export type Augment = typeof AugmentSchema.Type;

/**
 * Arguments schema for the dashboard hook.
 */
export const DashboardHookArgsSchema = Schema.Struct({
	...BaseHookSchema.fields,
	setDashboard: FunctionSchema(SetDashboardSchema, Schema.Void),
	augmentDashboard: FunctionSchema(AugmentSchema, Schema.Void),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the arguments of the dashboard hook.
 */
export interface DashboardHookArgs extends BaseHook {
	setDashboard: (args: SetDashboard) => Promise<void>;
	augmentDashboard: (args: Augment) => Promise<void>;
}

/**
 * Hook schema for the dashboard hook.
 */
export const DashboardHookSchema = makeHookSchema(DashboardHookArgsSchema);

/**
 * Type for the dashboard hook.
 */
export type DashboardHook = (args: DashboardHookArgs) => Promise<void>;
