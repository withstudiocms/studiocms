import { Schema, Struct } from 'effect';
import { FunctionSchema } from 'effectify/schemas';
import { type BaseHook, BaseHookSchema, makeHookSchema } from './_base';

/**
 * Schema for setting an authentication service.
 */
export const SetAuthServiceSchema = Schema.Struct({
	oAuthProvider: Schema.Struct({
		name: Schema.String,
		formattedName: Schema.String,
		svg: Schema.String,
		endpointPath: Schema.String,
		requiredEnvVariables: Schema.optional(Schema.mutable(Schema.Array(Schema.String))),
	}).mapFields(Struct.map(Schema.mutableKey)),
}).mapFields(Struct.map(Schema.mutableKey));

/**
 * Type for the arguments of the authentication hook.
 */
export type SetAuthService = typeof SetAuthServiceSchema.Type;

/**
 * Arguments schema for the authentication hook.
 */
export const AuthHookArgsSchema = Schema.Struct({
	...BaseHookSchema.fields,
	setAuthService: FunctionSchema(SetAuthServiceSchema, Schema.Void),
});

/**
 * Type for the authentication hook arguments.
 */
export interface AuthHookArgs extends BaseHook {
	setAuthService: (args: SetAuthService) => Promise<void>;
}

/**
 * Hook schema for the authentication hook.
 */
export const AuthHookSchema = makeHookSchema(AuthHookArgsSchema);

/**
 * Type for the authentication hook.
 */
export type AuthHook = (args: AuthHookArgs) => Promise<void>;
