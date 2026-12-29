import { Effect, Schema, Struct } from 'effect';

/**
 * Schema for the demo mode configuration.
 */
export const DemoModeSchema = Schema.Union([
	Schema.Boolean,
	Schema.Struct({
		username: Schema.String,
		password: Schema.String,
	}).mapFields(Struct.map(Schema.mutableKey)),
]).annotate({
	description: 'Demo Mode Configuration - Allows enabling demo mode with a username and password',
});

/**
 * Schema for the developer configuration.
 */
export const DeveloperConfigSchema = Schema.Struct({
	demoMode: DemoModeSchema.pipe(
		Schema.withDecodingDefault(Effect.succeed(false)),
		Schema.withConstructorDefault(Effect.succeed(false))
	).annotate({
		description: 'Demo Mode - Allows enabling or disabling of the demo mode',
	}),
})
	.mapFields(Struct.map(Schema.mutableKey))
	.annotate({
		title: 'Developer Configuration',
		description: 'Configuration options related to development features',
		identifier: 'DeveloperConfig',
	});

/**
 * Type for the developer configuration.
 */
export type DeveloperConfig = typeof DeveloperConfigSchema.Encoded;

/**
 * Resolved type for the developer configuration.
 */
export type DeveloperConfigResolved = typeof DeveloperConfigSchema.Type;
