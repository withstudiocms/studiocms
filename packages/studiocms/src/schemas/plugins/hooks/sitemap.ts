import { Schema, Struct } from 'effect';
import { FunctionSchema } from 'effectify/schemas';
import { type BaseHook, BaseHookSchema, makeHookSchema } from './_base';

/**
 * Schema for setting the sitemap.
 */
export const SetSitemapSchema = Schema.Struct({
	triggerSitemap: Schema.optional(Schema.Boolean),
	sitemaps: Schema.optional(
		Schema.mutable(
			Schema.Array(
				Schema.Struct({
					pluginName: Schema.String,
					sitemapXMLEndpointPath: Schema.Union([Schema.String, Schema.URL]),
				}).mapFields(Struct.map(Schema.mutableKey))
			)
		)
	),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for setting the sitemap.
 */
export type SetSitemap = typeof SetSitemapSchema.Type;

/**
 * Schema for the sitemap hook arguments.
 */
export const SitemapHookArgsSchema = Schema.Struct({
	...BaseHookSchema.fields,
	setSitemap: FunctionSchema(SetSitemapSchema, Schema.Void),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the sitemap hook arguments.
 */
export interface SitemapHookArgs extends BaseHook {
	setSitemap: (args: SetSitemap) => Promise<void>;
}

/**
 * Schema for the sitemap hook.
 */
export const SitemapHookSchema = makeHookSchema(SitemapHookArgsSchema);

/**
 * Type for the sitemap hook.
 */
export type SitemapHook = (args: SitemapHookArgs) => Promise<void>;
