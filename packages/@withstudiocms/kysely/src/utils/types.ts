import { Schema, SchemaGetter } from 'effect';

/**
 * Supported database dialects.
 */
export const DatabaseDialectSchema = Schema.Literals(['sqlite', 'mysql', 'postgres']);

/**
 * Supported database dialects.
 */
export type DatabaseDialect = typeof DatabaseDialectSchema.Encoded;

/**
 * Supported column types.
 */
export const ColumnTypeSchema = Schema.Literals(['integer', 'text']);

/**
 * Supported column types.
 */
export type ColumnType = typeof ColumnTypeSchema.Encoded;

/**
 * Trigger timing options.
 */
export const TriggerTimingSchema = Schema.Literals(['before', 'after']);

/**
 * Trigger timing options.
 */
export type TriggerTiming = typeof TriggerTimingSchema.Encoded;

/**
 * Trigger event options.
 */
export const TriggerEventSchema = Schema.Literals(['insert', 'update', 'delete']);

/**
 * Trigger event options.
 */
export type TriggerEvent = typeof TriggerEventSchema.Encoded;

/**
 * Defines a column in a database table.
 */
export const ColumnDefinitionSchema = Schema.Struct({
	name: Schema.String,
	type: ColumnTypeSchema,
	primaryKey: Schema.optional(Schema.Boolean),
	autoIncrement: Schema.optional(Schema.Boolean),
	notNull: Schema.optional(Schema.Boolean),
	unique: Schema.optional(Schema.Boolean),
	default: Schema.optional(Schema.Union([Schema.String, Schema.Number])),
	defaultSQL: Schema.optional(Schema.String),
	references: Schema.optional(
		Schema.Struct({
			table: Schema.String,
			column: Schema.String,
			onDelete: Schema.optional(Schema.Literals(['cascade', 'set null', 'restrict', 'no action'])),
		})
	),
});

/**
 * Defines a column in a database table.
 */
export type ColumnDefinition = typeof ColumnDefinitionSchema.Encoded;

/**
 * Defines an index on a database table.
 */
export const IndexDefinitionSchema = Schema.Struct({
	name: Schema.String,
	columns: Schema.mutable(Schema.Array(Schema.String)),
	unique: Schema.optional(Schema.Boolean),
});

/**
 * Defines an index on a database table.
 */
export type IndexDefinition = typeof IndexDefinitionSchema.Encoded;

/**
 * Defines a trigger on a database table.
 */
export const TriggerDefinitionSchema = Schema.Struct({
	name: Schema.String,
	timing: TriggerTimingSchema,
	event: TriggerEventSchema,
	// Body statements that can reference NEW/OLD. For SQLite/MySQL this is the trigger body;
	// for Postgres it's placed inside a trigger function that returns NEW/OLD automatically.
	bodySQL: Schema.String,
});

/**
 * Defines a trigger on a database table.
 */
export type TriggerDefinition = typeof TriggerDefinitionSchema.Encoded;

/**
 * Defines a database table schema.
 */
export const TableDefinitionSchema = Schema.Struct({
	name: Schema.String,
	deprecated: Schema.optional(Schema.Boolean),
	columns: Schema.Array(ColumnDefinitionSchema),
	indexes: Schema.optional(Schema.mutable(Schema.Array(IndexDefinitionSchema))),
	triggers: Schema.optional(Schema.mutable(Schema.Array(TriggerDefinitionSchema))),
});

/**
 * Defines a database table schema.
 */
export type TableDefinition = typeof TableDefinitionSchema.Encoded;

/**
 * Defines the structure of the saved schema in the database, which includes an array of table definitions.
 */
export const StringifiedTableDefinitionArraySchema = Schema.Array(TableDefinitionSchema).pipe(
	Schema.decodeTo(Schema.String, {
		decode: SchemaGetter.transform((tableDefs) => JSON.stringify(tableDefs)),
		encode: SchemaGetter.transform((str) =>
			Schema.decodeUnknownSync(Schema.Array(TableDefinitionSchema))(JSON.parse(str))
		),
	}),
	Schema.annotate({
		identifier: 'StringifiedTableDefinitionArraySchema',
		title: 'Stringified Table Definition Array Schema',
		description: 'A schema for an array of table definitions that are stringified.',
		documentation:
			'This schema is used to handle an array of table definitions that are stored as a JSON string in the database.',
	}),
	Schema.overrideToFormatter(() => (value) => JSON.stringify(value))
);

/**
 * A utility function to stringify an array of table definitions using the defined schema.
 *
 * @param tableDefinitions - An array of table definitions to be stringified.
 * @returns A string representation of the table definitions.
 */
export const stringifyTableSchema = Schema.decodeEffect(StringifiedTableDefinitionArraySchema);

/**
 * A utility function to parse a stringified array of table definitions back into its original structure using the defined schema.
 *
 * @param str - A string representation of the table definitions.
 * @returns An array of table definitions.
 */
export const parseTableSchema = Schema.encodeEffect(StringifiedTableDefinitionArraySchema);
