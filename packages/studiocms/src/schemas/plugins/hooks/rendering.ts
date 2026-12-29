import { Schema, Struct } from 'effect';
import { FunctionSchema } from 'effectify/schemas';
import { PageTypesSchema } from '../shared';
import { type BaseHook, BaseHookSchema, makeHookSchema } from './_base';

/**
 * Schema for post-processors that can be applied to the rendered content.
 */
export const PostProcessorSchema = Schema.Struct({
	id: Schema.String,
	postProcessor: Schema.String,
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * This module defines schemas for rendering augmentations in the StudioCMS plugin system.
 */
export const RenderAugmentBaseSchema = Schema.Struct({
	id: Schema.String,
	components: Schema.Record(Schema.String, Schema.mutableKey(Schema.String)),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Represents an augmentation to the rendering process that adds a component with specified properties.
 */
export const ComponentRenderAugmentSchema = Schema.Struct({
	...RenderAugmentBaseSchema.fields,
	type: Schema.Literal('component'),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Represents an augmentation to the rendering process that adds HTML content before the main content (prefix).
 */
export const PrefixRenderAugmentSchema = Schema.Struct({
	...RenderAugmentBaseSchema.fields,
	type: Schema.Literal('prefix'),
	html: Schema.String,
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Represents an augmentation to the rendering process that adds HTML content after the main content (suffix).
 */
export const SuffixRenderAugmentSchema = Schema.Struct({
	...RenderAugmentBaseSchema.fields,
	type: Schema.Literal('suffix'),
	html: Schema.String,
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Represents an augmentation to the rendering process that applies a post-processing function to the rendered content.
 */
export const PostProcessorAugmentSchema = Schema.Struct({
	...PostProcessorSchema.fields,
	type: Schema.Literal('post-processor'),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Represents an augmentation to the rendering process, which can be of three types:
 * - Component: Augments the rendering by adding a component with specified properties.
 * - Prefix: Augments the rendering by adding HTML content before the main content.
 * - Suffix: Augments the rendering by adding HTML content after the main content.
 * - Post-Processor: Augments the rendering by applying a post-processing function to the rendered content.
 */
export const RenderAugmentSchema = Schema.Union([
	ComponentRenderAugmentSchema,
	PrefixRenderAugmentSchema,
	SuffixRenderAugmentSchema,
	PostProcessorAugmentSchema,
]);

/**
 * Represents an array of rendering augmentations, allowing for multiple augmentations to be applied to the rendering process.
 */
export const RenderAugmentsSchema = Schema.mutable(Schema.Array(RenderAugmentSchema));

/**
 * Schema for setting the rendering configuration, including page types, augmentations, and post-processors.
 */
export const SetRenderingSchema = Schema.Struct({
	pageTypes: PageTypesSchema,
	augments: Schema.optional(RenderAugmentsSchema),
	postProcessor: Schema.optional(PostProcessorSchema),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the rendering configuration set by the plugin.
 */
export type SetRendering = typeof SetRenderingSchema.Type;

/**
 * Schema for the rendering hook arguments.
 */
export const RenderingHookArgsSchema = Schema.Struct({
	...BaseHookSchema.fields,
	setRendering: FunctionSchema(SetRenderingSchema, Schema.Void),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the rendering hook arguments.
 */
export interface RenderingHookArgs extends BaseHook {
	setRendering: (args: SetRendering) => Promise<void>;
}

/**
 * Schema for the rendering hook.
 */
export const RenderingHookSchema = makeHookSchema(RenderingHookArgsSchema);

/**
 * Type for the rendering hook.
 */
export type RenderingHook = (args: RenderingHookArgs) => Promise<void>;
