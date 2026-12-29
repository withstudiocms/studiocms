import { Schema, Struct } from 'effect';
import { FunctionSchema } from 'effectify/schemas';
import { AstroIntegrationLoggerSchema } from '../../external-schemas';

/**
 * Base hook schema containing common fields for all hooks.
 */
export const BaseHookSchema = Schema.Struct({
	logger: AstroIntegrationLoggerSchema,
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the base hook.
 */
export type BaseHook = typeof BaseHookSchema.Type;

/**
 * Creates a hook schema for the given arguments schema.
 */
export const makeHookSchema = <A, I>(argsSchema: Schema.Codec<A, I>) =>
	Schema.optional(FunctionSchema(argsSchema, Schema.Void)).annotate({
		description:
			'A hook schema for validating the structure of hooks that plugins can implement to integrate with various aspects of the StudioCMS system.',
	});
