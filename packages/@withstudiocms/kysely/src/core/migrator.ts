import { Effect } from 'effect';
import type { Dialect, Kysely } from 'kysely';
import {
	type Migration,
	type MigrationInfo,
	type MigrationProvider,
	type MigrationResultSet,
	Migrator,
} from 'kysely/migration';
import { kyselyClient, makeDBClientLive } from './client';
import { MigratorError } from './errors';

/**
 * Wraps a synchronous computation in an Effect, converting any thrown errors into a MigratorError.
 *
 * @template A - The result type produced by the provided computation.
 * @param _try - A no-argument function performing the computation. If this function throws, the thrown value is captured as the `cause`.
 * @returns An Effect that, when executed, runs the provided function and yields its result of type `A`. If the function throws, the Effect fails with a `MigratorError` whose `cause` is the original thrown value.
 *
 * @remarks
 * - Use this helper to normalize synchronous exceptions to `MigratorError` for consistent upstream error handling.
 * - This helper is intended for synchronous code paths; to wrap Promise-returning code, use the appropriate asynchronous Effect combinator.
 */
const useWithError = <A>(_try: () => A): Effect.Effect<A, MigratorError, never> =>
	Effect.try({
		try: _try,
		catch: (cause) => new MigratorError({ cause }),
	});

/**
 * Wraps a promise-producing callback in an Effect produced by Effect.tryPromise,
 * mapping any thrown/rejected value to a MigratorError.
 *
 * @typeParam A - The resolved value type of the promise returned by the provided callback.
 *
 * @param _try - A function that returns a Promise<A>. This function will be executed by Effect.tryPromise.
 *
 * @returns An Effect that, when executed, runs the provided promise factory and yields its resolved value of type A,
 *          or fails with a MigratorError containing the original cause when the promise rejects or an exception is thrown.
 *
 * @remarks
 * - This helper centralizes error mapping so callers receive a consistent MigratorError on failure.
 * - The underlying implementation uses Effect.tryPromise with a catch handler that constructs MigratorError.
 *
 * @example
 * // Produces an Effect that either succeeds with a string or fails with MigratorError
 * const effect = useWithErrorPromise(() => fetchStringFromRemote());
 */
const useWithErrorPromise = <A>(_try: () => Promise<A>): Effect.Effect<A, MigratorError, never> =>
	Effect.tryPromise({
		try: _try,
		catch: (cause) => new MigratorError({ cause }),
	});

/**
 * A MigrationProvider that directly serves a provided set of migrations.
 *
 * This class implements the MigrationProvider interface by storing a static
 * record of migrations passed in at construction time. When getMigrations()
 * is called, it simply returns this stored record.
 *
 * @remarks
 * - This provider is useful for scenarios where migrations are defined
 *   programmatically or imported as modules, rather than read from files.
 *
 * @example
 * const migrations = {
 *   '20230101T000000_initial': { up: async (db) => { ... }, down: async (db) => { ... } },
 *   '20230201T000000_add_users': { up: async (db) => { ... }, down: async (db) => { ... } },
 * };
 *
 * const provider = new PassthroughMigrationProvider(migrations);
 */
export class PassthroughMigrationProvider implements MigrationProvider {
	constructor(migrations: Record<string, Migration>) {
		this.migrations = migrations;
	}

	private migrations: Record<string, Migration>;

	async getMigrations(): Promise<Record<string, Migration>> {
		return this.migrations;
	}
}

/**
 * Create a factory for constructing a Kysely `Migrator` that loads migration files from a filesystem folder.
 *
 * @typeParam Schema - The database schema type parameter for the provided `Kysely` instance.
 * @param migrationFolder - Filesystem path to the directory containing migration files. This path is forwarded to the `FileMigrationProvider`.
 * @returns A function that accepts a `Kysely<Schema>` instance and returns the result of `useWithError(...)` which constructs a `Migrator` configured with the given `db` and a `FileMigrationProvider` that uses the captured `fs`, `path`, and the provided `migrationFolder`.
 *
 * @remarks
 * - The returned function does not run migrations; it only constructs the `Migrator` (wrapped in the `useWithError` error-handling helper).
 * - `fs` and `path` are captured from the module scope and used by the underlying `FileMigrationProvider`.
 *
 * @example
 * const getMigrator = kyselyMigrator('./migrations');
 * const migratorInstance = getMigrator(kyselyInstance);
 */
const kyselyMigrator =
	(migrations: Record<string, Migration>) =>
	<Schema>(db: Kysely<Schema>): Effect.Effect<Migrator, MigratorError, never> =>
		useWithError(
			() =>
				new Migrator({
					db,
					provider: new PassthroughMigrationProvider(migrations),
				})
		);

/**
 * Interface representing the migration service with various migration operations.
 */
export interface MigratorService {
	readonly toLatest: Effect.Effect<MigrationResultSet, MigratorError, never>;
	readonly down: Effect.Effect<MigrationResultSet, MigratorError, never>;
	readonly up: Effect.Effect<MigrationResultSet, MigratorError, never>;
	readonly status: Effect.Effect<readonly MigrationInfo[], MigratorError, never>;
}

/**
 * Creates an Effect that builds a migration helper object for a given migration folder.
 *
 * @template Schema - The database schema type used by the migrator.
 *
 * @param migrationFolder - Path to the directory containing migration files.
 *
 * @returns An Effect which, when executed, yields a readonly object with migration helper functions:
 *  - toLatest: Runs all pending migrations to bring the database schema to the latest version.
 *  - up: Applies the next pending migration.
 *  - down: Reverts the most recently applied migration.
 *  - status: Retrieves the current migration list/status (e.g. applied vs. pending).
 *
 * Each helper is derived from an underlying migrator base and is wrapped via `useWithErrorPromise`
 * so that operations surface errors in a consistent, promise-friendly manner.
 *
 * Note: This function returns an Effect (deferred computation). You must run/interpret the Effect
 * to obtain and invoke the migration helpers.
 */
const makeMigrator = <Schema>(
	migrations: Record<string, Migration>
): Effect.Effect<MigratorService, MigratorError, Kysely<Schema>> =>
	kyselyClient<Schema>().pipe(
		Effect.flatMap(kyselyMigrator(migrations)),
		Effect.map((base) => ({
			toLatest: useWithErrorPromise(() => base.migrateToLatest()),
			down: useWithErrorPromise(() => base.migrateDown()),
			up: useWithErrorPromise(() => base.migrateUp()),
			status: useWithErrorPromise(() => base.getMigrations()),
		}))
	);

/**
 * Create a "live" migrator Effect for a specific SQL dialect.
 *
 * This factory returns an Effect that, when executed, will:
 * - instantiate a Kysely client configured for the provided dialect (via makeKyselyClient),
 * - obtain a database client from the dbClient service,
 * - create a migrator that reads migration files from the package's ./migrations directory,
 * - and provide the Kysely client service to the migrator.
 *
 * @typeParam Schema - The Kysely schema type describing your database shape.
 * @param dialect - The SQL dialect to configure the Kysely client for (e.g., "postgres", "sqlite").
 * @param migrationFolder - Filesystem path to the directory containing migration files.
 * @returns An Effect that produces a configured migrator instance when run. The Effect may fail if the database client cannot be created, the Kysely client cannot be provided, or the migrations folder cannot be accessed/loaded.
 *
 * @remarks
 * - The migrations folder path is resolved relative to this module's __dirname ("./migrations").
 * - The returned Effect expects the runtime/environment to support the underlying Effect and service provisioning primitives used here.
 *
 * @example
 * // Run the returned Effect to obtain and use the migrator in your application runtime.
 */
export const makeMigratorLive = <Schema>(
	dialect: Dialect,
	migrations: Record<string, Migration>
): Effect.Effect<MigratorService, MigratorError, never> =>
	makeDBClientLive<Schema>(dialect).pipe(
		Effect.flatMap(({ db }) =>
			makeMigrator<Schema>(migrations).pipe(Effect.provideService(kyselyClient<Schema>(), db))
		)
	);
