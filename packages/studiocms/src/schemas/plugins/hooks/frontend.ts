import { Schema, Struct } from 'effect';
import { FunctionSchema } from 'effectify/schemas';
import { FrontendNavigationLinksSchema } from '../shared';
import { type BaseHook, BaseHookSchema, makeHookSchema } from './_base';

/**
 * Schema for setting frontend configuration.
 */
export const SetFrontendSchema = Schema.Struct({
	frontendNavigationLinks: FrontendNavigationLinksSchema,
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for setting frontend configuration.
 */
export type SetFrontend = typeof SetFrontendSchema.Type;

/**
 * Schema for the frontend hook arguments.
 */
export const FrontendHookArgsSchema = Schema.Struct({
	...BaseHookSchema.fields,
	setFrontend: FunctionSchema(SetFrontendSchema, Schema.Void),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the frontend hook arguments.
 */
export interface FrontendHookArgs extends BaseHook {
	setFrontend: (args: SetFrontend) => Promise<void>;
}

/**
 * Schema for the frontend hook.
 */
export const FrontendHookSchema = makeHookSchema(FrontendHookArgsSchema);

/**
 * Type for the frontend hook.
 */
export type FrontendHook = (args: FrontendHookArgs) => Promise<void>;
