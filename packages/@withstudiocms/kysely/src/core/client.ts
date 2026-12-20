import { Context, Effect, pipe, Schema } from 'effect';
import { type Dialect, Kysely, NoResultError } from 'kysely';
import {
	type DatabaseError,
	type DBCallbackFailure,
	NotFoundError,
	QueryError,
	QueryParseError,
} from './errors';

/**
 * Type alias for an Effect-wrapped database operation that accepts a Kysely instance and returns a result.
 *
 * This type represents a higher-order function that takes a callback function as an argument.
 * The callback function receives a Kysely<Schema> instance and returns a Promise of type T.
 * The outer function returns an Effect that, when executed, yields another Effect.
 * The inner Effect resolves to the result of type T or fails with one of the specified error types.
 *
 * Type Parameters:
 * - Schema: The Kysely schema type representing the database structure.
 * - T: The type of the result produced by the callback function.
 *
 * Error Types:
 * - NotFoundError: Indicates that a requested resource was not found in the database.
 * - QueryError: Represents errors that occur during query execution.
 * - DBCallbackFailure: Represents failures that occur within the database callback function.
 */
export type EffectDb<S> = <T>(
	fn: (db: Kysely<S>) => Promise<T>
) => Effect.Effect<T, NotFoundError | QueryError | DBCallbackFailure>;

/**
 * Type alias for an asynchronous query function that accepts input and returns a Promise of output.
 *
 * This type represents a function that takes an input of type I and returns a Promise
 * that resolves to a value of type O. It is commonly used to define database query functions
 * that perform asynchronous operations.
 *
 * Type Parameters:
 * - I: The type of the input parameter accepted by the query function.
 * - O: The type of the output value produced by the query function.
 */
export type QueryFn<I, O> = (input: I) => Promise<O>;

/**
 * Type alias for an Effect-wrapped database operation that accepts a Kysely instance and returns a result.
 *
 * This type represents a higher-order function that takes a callback function as an argument.
 * The callback function receives a Kysely<Schema> instance and returns a Promise of type T.
 * The outer function returns an Effect that, when executed, yields another Effect.
 * The inner Effect resolves to the result of type T or fails with one of the specified error types.
 *
 * Type Parameters:
 * - Schema: The Kysely schema type representing the database structure.
 * - T: The type of the result produced by the callback function.
 *
 * Error Types:
 * - NotFoundError: Indicates that a requested resource was not found in the database.
 * - QueryError: Represents errors that occur during query execution.
 * - DBCallbackFailure: Represents failures that occur within the database callback function.
 */
export type DBCallback<S> = <T>(
	fn: (db: Kysely<S>) => Promise<T>
) => Effect.Effect<T, NotFoundError | QueryError | DBCallbackFailure, never>;

/**
 * Base interface for a database client providing access to the Kysely instance and effectful operations.
 *
 * Type Parameters:
 * - Schema: The Kysely schema type representing the database structure.
 */
interface DBClientBase<S> {
	readonly db: Kysely<S>;
	readonly effectDb: <T>(
		fn: (db: Kysely<S>) => Promise<T>
	) => Effect.Effect<T, NotFoundError | QueryError | DBCallbackFailure, never>;
}

interface DBCodecs<S> {
	/**
	 * Creates a function that encodes input data before executing a database operation.
	 *
	 * @param params.encoder - A schema capable of encoding IType to IEncoded.
	 * @param params.callbackFn - A function that performs the database operation using the encoded input.
	 *
	 * @returns A function that accepts input of type CIType and returns an Effect yielding O or failing with DatabaseError.
	 */
	readonly withEncoder: <IEncoded, IType, O>({
		callbackFn,
		encoder,
	}: {
		encoder: Schema.Codec<IType, IEncoded>;
		callbackFn: (
			query: DBCallback<S>,
			input: IEncoded
		) => Effect.Effect<O, NotFoundError | QueryError | DBCallbackFailure, never>;
	}) => (
		input: IType
	) => Effect.Effect<O, DatabaseError | NotFoundError | QueryError | DBCallbackFailure, never>;

	/**
	 * Creates a function that decodes output data after executing a database operation.
	 *
	 * @param params.decoder - A schema used to decode OEncoded into OType.
	 * @param params.callbackFn - A function that performs the database operation and returns encoded output.
	 *
	 * @returns A zero-argument function that returns an Effect yielding OType or failing with DatabaseError.
	 */
	readonly withDecoder: <OEncoded, OType>({
		decoder,
		callbackFn,
	}: {
		decoder: Schema.Codec<OType, OEncoded>;
		callbackFn: (
			query: DBCallback<S>,
			input: undefined
		) => Effect.Effect<OEncoded, NotFoundError | QueryError | DBCallbackFailure, never>;
	}) => () => Effect.Effect<
		OType,
		DatabaseError | NotFoundError | QueryError | DBCallbackFailure,
		never
	>;

	/**
	 * Creates a function that both encodes input data and decodes output data around a database operation.
	 *
	 * @param params.encoder - A schema capable of encoding IType to IEncoded.
	 * @param params.decoder - A schema used to decode OEncoded into OType.
	 * @param params.callbackFn - A function that performs the database operation using the encoded input and returns encoded output.
	 *
	 * @returns A function that accepts input of type CIType and returns an Effect yielding OType or failing with DatabaseError.
	 */
	readonly withCodec: <IEncoded, IType, OEncoded, OType>({
		encoder,
		decoder,
		callbackFn,
	}: {
		encoder: Schema.Codec<IType, IEncoded>;
		decoder: Schema.Codec<OType, OEncoded>;
		callbackFn: (
			query: DBCallback<S>,
			input: IEncoded
		) => Effect.Effect<OEncoded, NotFoundError | QueryError | DBCallbackFailure, never>;
	}) => (
		input: IType
	) => Effect.Effect<OType, DatabaseError | NotFoundError | QueryError | DBCallbackFailure, never>;
}

/**
 * Comprehensive interface for a database client combining base functionality and codec-based helpers.
 *
 * Type Parameters:
 * - Schema: The Kysely schema type representing the database structure.
 */
export interface DBClientInterface<S> extends DBClientBase<S>, DBCodecs<S> {}

/**
 * Type alias for an Effect that yields a Kysely database client for the specified schema.
 *
 * This type represents an Effect that, when executed, provides a Kysely<Schema> instance.
 * The Effect requires a DBClientInterface<Schema> as its environment and does not fail.
 *
 * Type Parameters:
 * - Schema: The Kysely schema type representing the database structure.
 */
export type KyselyDBClientRaw<S> = Effect.Effect<DBClientInterface<S>, never, Kysely<S>>;

/**
 * Type alias for an Effect that provides a live Kysely database client for the specified schema.
 *
 * This type represents an Effect that, when executed, yields no value but requires
 * a DBClientInterface<Schema> as its environment. It is used to set up and provide
 * a live Kysely client instance in the Effect context.
 *
 * Type Parameters:
 * - Schema: The Kysely schema type representing the database structure.
 */
export type KyselyDBClientLive<S> = Effect.Effect<DBClientInterface<S>, never, never>;

/**
 * Converts a query function into an Effect-wrapped operation.
 *
 * This function takes a query function and its input, and returns an Effect that,
 * when executed, attempts to run the query. If the query succeeds, the Effect resolves
 * to the query result. If the query fails with a NoResultError, the Effect fails with
 * a NotFoundError. For other errors, the Effect fails with a QueryError.
 *
 * @param query The query function to be executed.
 * @param input The input value to be passed to the query function.
 * @returns An Effect that resolves to the query result or fails with an appropriate error.
 */
const toEffect = <I, O>(
	query: QueryFn<I, O>,
	input: I
): Effect.Effect<O, NotFoundError | QueryError, never> =>
	Effect.tryPromise({
		try: () => query(input),
		catch: (error) => {
			if (error instanceof NoResultError) return new NotFoundError();

			if (error instanceof Error) return new QueryError({ message: error.message });

			return new QueryError({ message: String(error) });
		},
	});

/**
 * Encode a value using the provided schema and normalize schema parse errors into QueryParseError.
 *
 * Type parameters:
 * - IEncoded: The encoded representation produced by the schema.
 * - IType: The input value type accepted by the schema.
 *
 * Parameters:
 * - inputSchema: A schema capable of encoding IType to IEncoded.
 * - input: The value to encode.
 *
 * Returns:
 * - An Effect that yields the encoded value (IEncoded) on success, or fails with a QueryParseError
 *   wrapping the underlying schema parse error on failure.
 *
 * Notes:
 * - This function delegates encoding to the schema's encode function and maps any schema parse
 *   errors to QueryParseError to provide a consistent error type for callers.
 */
const encode = <IEncoded, IType>(inputSchema: Schema.Codec<IType, IEncoded>, input: IType) =>
	pipe(
		input,
		Schema.encodeEffect(inputSchema),
		Effect.mapError((parseError) => new QueryParseError({ parseError }))
	);

/**
 * Decode a value using the provided schema and convert decoding failures into a QueryParseError.
 *
 * @typeParam OEncoded - The encoded/input representation accepted by the schema.
 * @typeParam OType - The target/decoded output type produced by the schema.
 * @param outputSchema - The schema used to decode `encoded` from `OEncoded` to `OType`.
 * @param encoded - The value to decode.
 * @returns An Effect that resolves to the decoded value of type `OType` on success, or fails with a {@link QueryParseError}
 *          that wraps the underlying parse error when decoding fails.
 *
 * @remarks
 * This helper pipes `encoded` through the schema decoder and maps any parse errors to a `QueryParseError`
 * so callers receive a consistent error type for schema validation failures.
 */
const decode = <OEncoded, OType>(outputSchema: Schema.Codec<OType, OEncoded>, encoded: OEncoded) =>
	pipe(
		encoded,
		Schema.decodeEffect(outputSchema),
		Effect.mapError((parseError) => new QueryParseError({ parseError }))
	);

/**
 * Creates a context service tag for a Kysely client bound to a specific database schema.
 *
 * @template Schema - The Kysely schema type that describes the database tables and columns.
 * @returns Context.Service<Kysely<Schema>> — a tag identifying the Kysely client instance for the given schema.
 */
export const kyselyClient = <S>() =>
	Context.Service<Kysely<S>>('@withstudiocms/kysely/core/client.kyselyClient');

/**
 * Creates a new Kysely client instance for the given schema and dialect.
 *
 * @template S - The Kysely schema type describing the database tables and columns.
 * @param dialect - The database dialect to use for the Kysely client.
 * @returns A new Kysely client instance configured with the specified schema and dialect.
 */
const makeKyselyClient = <S>(dialect: Dialect) => new Kysely<S>({ dialect });

/**
 * Creates a new database client instance wrapped in an Effect context.
 *
 * @template S - The Kysely schema type describing the database tables and columns.
 * @returns An Effect-wrapped database client providing access to the Kysely instance and helper functions.
 */
const dbClient = <S>(): KyselyDBClientRaw<S> =>
	Effect.gen(function* () {
		const db = yield* kyselyClient<S>();

		/**
		 * Effect-wrapped helper that runs an asynchronous operation against the shared Kysely<Schema> instance.
		 *
		 * This utility accepts a callback which receives the configured Kysely<Schema> client (rawDB)
		 * and returns a Promise of some result. The callback is converted into an Effect via `toEffect`,
		 * ensuring the provided operation runs with the same underlying database client inside the Effect system.
		 *
		 * @remarks
		 * - Errors thrown or rejected inside the callback are propagated through the returned Effect.
		 * - Use this helper to perform database operations in a composable Effect-based workflow while reusing the configured `rawDB`.
		 *
		 * @example
		 * const effect = db((client) => client.selectFrom('users').selectAll().execute());
		 */
		const effectDb: EffectDb<S> = Effect.fn(<T>(fn: (db: Kysely<S>) => Promise<T>) =>
			toEffect(fn, db)
		);

		/**
		 * Creates a helper that encodes a plain input object and executes a query with the encoded value, returning an effectful result.
		 *
		 * This higher-order function accepts an encoder schema and a query function. It returns a new function that:
		 * - accepts a cleaned input object (CIType — i.e., IType with `never` properties stripped),
		 * - encodes the input to the wire/storage shape (IEncoded) using the provided schema,
		 * - invokes the provided query function with the encoded value,
		 * - and returns the resulting Effect which may fail with a DatabaseError or succeed with a value of type O.
		 *
		 * The returned function performs encoding and query execution inside the Effect/IO context; no synchronous throws are expected.
		 *
		 * @param options.encoder - A schema implementing S.Schema<IType, IEncoded> used to encode the input before running the query.
		 * @param options.query - A function that accepts the encoded value (IEncoded) and returns an Effect that yields O or fails with DatabaseError.
		 *
		 * @returns A function that accepts input: CIType and returns Effect.Effect<O, DatabaseError>. The effect encodes the input and runs the query inside the Effect runtime.
		 */
		const withEncoder: DBCodecs<S>['withEncoder'] =
			<IEncoded, IType, O>({
				callbackFn,
				encoder,
			}: {
				encoder: Schema.Codec<IType, IEncoded>;
				callbackFn: (
					query: DBCallback<S>,
					input: IEncoded
				) => Effect.Effect<O, NotFoundError | QueryError | DBCallbackFailure, never>;
			}) =>
			(input: IType) =>
				encode(encoder, input).pipe(Effect.flatMap((encoded) => callbackFn(effectDb, encoded)));

		/**
		 * Create an effectful operation that runs a query and decodes its result.
		 *
		 * @template OEncoded - The encoded/transport representation returned by the query (e.g. raw DB row).
		 * @template OType - The target decoded TypeScript type produced by the provided schema.
		 *
		 * @param options.decoder - A schema (e.g. io-ts, zod-like or internal Schema) that can decode/validate the query result
		 *                          from OEncoded into OType. If decoding fails, the resulting effect fails with a decoding error
		 *                          (wrapped as a DatabaseError).
		 * @param options.query - A parameterless query function (QueryFn<undefined, OEncoded>) that when executed produces
		 *                         an OEncoded value inside an Effect. Any error raised by the query is surfaced as a DatabaseError.
		 *
		 * @returns A zero-argument function which, when invoked, returns an Effect that:
		 *          - executes the provided query,
		 *          - attempts to decode the query result using the provided schema,
		 *          - on success yields the decoded OType value,
		 *          - on failure fails with a DatabaseError (either from the query or from decoding).
		 *
		 * @example
		 * const run = withDecoder({ decoder: userSchema, query: fetchUserRow });
		 * const effect = run(); // Effect< userType, DatabaseError >
		 */
		const withDecoder: DBCodecs<S>['withDecoder'] =
			<OEncoded, OType>({
				decoder,
				callbackFn,
			}: {
				decoder: Schema.Codec<OType, OEncoded, never>;
				callbackFn: (
					query: DBCallback<S>,
					input: undefined
				) => Effect.Effect<OEncoded, NotFoundError | QueryError | DBCallbackFailure, never>;
			}) =>
			(): Effect.Effect<OType, DatabaseError | NotFoundError | QueryError | DBCallbackFailure> =>
				callbackFn(effectDb, undefined).pipe(Effect.flatMap((res) => decode(decoder, res)));

		/**
		 * Creates a codec-wrapped query function that composes an encoder, a query, and a decoder into a single Effectful operation.
		 *
		 * @param params - An object containing the encoder, decoder and query.
		 * @param params.encoder - Schema that encodes values of IType into IEncoded.
		 * @param params.decoder - Schema that decodes values of OEncoded into OType.
		 * @param params.query - Function that accepts IEncoded and returns an Effect producing OEncoded (or failing with DatabaseError).
		 *
		 * @returns A function which accepts an input of type CIType and returns an Effect that yields OType or fails with DatabaseError.
		 *
		 * @remarks
		 * The returned function executes the following steps in sequence:
		 * 1. Encode the provided input using the `encoder` schema.
		 * 2. Run the `query` with the encoded value to obtain an encoded response.
		 * 3. Decode the response using the `decoder` schema and return the resulting OType.
		 *
		 * Failures propagated by the returned Effect may include:
		 * - Encoding/decoding validation errors from the provided schemas.
		 * - Database/query errors emitted by the `query` Effect (DatabaseError).
		 *
		 * @example
		 * const getUser = withCodec({
		 *   encoder: UserIdSchema,
		 *   decoder: UserSchema,
		 *   query: (encoded) => db.queryUser(encoded),
		 * });
		 *
		 * // getUser returns Effect<User, DatabaseError>
		 * const effect = getUser({ id: 'abc' });
		 */
		const withCodec: DBCodecs<S>['withCodec'] =
			<IEncoded, IType, OEncoded, OType>({
				encoder,
				decoder,
				callbackFn,
			}: {
				encoder: Schema.Codec<IType, IEncoded>;
				decoder: Schema.Codec<OType, OEncoded>;
				callbackFn: (
					query: DBCallback<S>,
					input: IEncoded
				) => Effect.Effect<OEncoded, NotFoundError | QueryError | DBCallbackFailure, never>;
			}) =>
			(
				input: IType
			): Effect.Effect<OType, DatabaseError | NotFoundError | QueryError | DBCallbackFailure> =>
				encode(encoder, input).pipe(
					Effect.flatMap((encoded) => callbackFn(effectDb, encoded)),
					Effect.flatMap((res) => decode(decoder, res))
				);

		return {
			db,
			effectDb,
			withCodec,
			withDecoder,
			withEncoder,
		} as DBClientInterface<S>;
	});

/**
 * Provides a live implementation of the Kysely database client for StudioCMS.
 *
 * This function creates and configures a Kysely client using the provided SQL dialect
 * and makes it available as a service in the Effect context. It is intended to be used
 * in the application layer to set up database access.
 *
 * @param dialect - The SQL dialect implementation to use with Kysely (e.g., PostgresDialect, MysqlDialect).
 * @returns An Effect that provides the Kysely client for the StudioCMS database schema.
 *
 * @example
 * ```ts
 * import { makeDBClientLive } from '@withstudiocms/kysely';
 * import { PostgresDialect } from 'kysely-postgres';
 *
 * const dbEffect = makeDBClientLive(new PostgresDialect({
 *   // connection config
 * }));
 * ```
 */
export const makeDBClientLive = <S>(dialect: Dialect): KyselyDBClientLive<S> =>
	dbClient<S>().pipe(Effect.provideService(kyselyClient<S>(), makeKyselyClient(dialect)));
