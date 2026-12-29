import { Schema, Struct } from 'effect';
import { FunctionSchema } from 'effectify/schemas';
import { AstroIntegrationSchema } from '../../external-schemas';
import { type BaseHook, BaseHookSchema, makeHookSchema } from './_base';

/**
 * Schema for the addIntegrations argument, which can be a single Astro integration or an array of Astro integrations.
 */
export const AddIntegrationsSchema = Schema.Union([
	AstroIntegrationSchema,
	Schema.mutable(Schema.Array(AstroIntegrationSchema)),
]);

/**
 * Type for the addIntegrations argument.
 */
export type AddIntegrations = typeof AddIntegrationsSchema.Type;

/**
 * Arguments schema for the Astro config hook.
 */
export const AstroConfigHookArgsSchema = Schema.Struct({
	...BaseHookSchema.fields,
	addIntegrations: FunctionSchema(AddIntegrationsSchema, Schema.Void),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the arguments of the Astro config hook.
 */
export interface AstroConfigHookArgs extends BaseHook {
	addIntegrations: (args: AddIntegrations) => Promise<void>;
}

/**
 * Hook schema for the Astro config hook.
 */
export const AstroConfigHookSchema = makeHookSchema(AstroConfigHookArgsSchema);

/**
 * Type for the Astro config hook.
 */
export type AstroConfigHook = (args: AstroConfigHookArgs) => Promise<void>;
