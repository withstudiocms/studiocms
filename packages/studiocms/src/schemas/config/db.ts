import { Effect, Schema, Struct } from 'effect';

/**
 * Schema for the database configuration.
 */
export const DbConfigSchema = Schema.Struct({
	dialect: Schema.Literals(['libsql', 'postgres', 'mysql'])
		.pipe(
			Schema.withDecodingDefault(Effect.succeed('libsql' as const)),
			Schema.withConstructorDefault(Effect.succeed('libsql' as const))
		)
		.annotate({
			description: 'Database Dialect to use',
		}),
})
	.mapFields(Struct.map(Schema.mutableKey))
	.annotate({
		title: 'Database Configuration',
		description: 'Configuration options related to the database',
		identifier: 'DbConfig',
	});

/**
 * Type for the database configuration.
 */
export type DbConfig = typeof DbConfigSchema.Encoded;

/**
 * Resolved type for the database configuration.
 */
export type DbConfigResolved = typeof DbConfigSchema.Type;
