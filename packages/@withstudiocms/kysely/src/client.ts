import { Context, Layer } from 'effect';
import type { Dialect } from 'kysely';
import { type DBClientInterface, type KyselyDBClientLive, makeDBClientLive } from './core/client';
import type { DBCallbackFailure } from './core/errors';

export type { Dialect } from 'kysely';
export type { DBCallbackFailure, DBClientInterface, KyselyDBClientLive };

/**
 * Implementation interface for the Kysely database client service.
 */
export interface KyselyDBClientServiceImpl {
	/**
	 * Retrieves a live database client configured for the specified SQL dialect.
	 */
	getDBClientLive: <Schema>(dialect: Dialect) => KyselyDBClientLive<Schema>;
}

/**
 * Factory that creates a live database client configured for the specified SQL dialect.
 *
 * This exported helper forwards the provided dialect to an underlying `makeDBClientLive`
 * implementation and returns the resulting database client instance typed to the supplied
 * schema generic.
 *
 * @typeParam Schema - The database schema type describing tables, columns and relations.
 *                      Defaults to `StudioCMSDatabaseSchema`.
 * @param dialect - The SQL dialect or driver configuration used to instantiate the client
 *                  (e.g., PostgreSQL, MySQL, SQLite, etc.).
 * @returns A fully configured, live database client instance typed to `Schema`.
 *
 * @example
 * // Create a client for the Chosen dialect:
 * // const db = getDBClientLive<MySchema>(yourDriver);
 */
export const getDBClientLive = <Schema>(dialect: Dialect) => makeDBClientLive<Schema>(dialect);

/**
 * Service for providing a live Kysely database client.
 *
 * This service exposes a method to obtain a live database client configured for a specific SQL dialect.
 */
export class KyselyDBClientService extends Context.Service<
	KyselyDBClientService,
	KyselyDBClientServiceImpl
>()('@withstudiocms/kysely/client/KyselyDBClientService') {
	/**
	 * Live layer providing a Kysely database client service.
	 */
	static Live = Layer.succeed(this, {
		getDBClientLive: <Schema>(dialect: Dialect) => getDBClientLive<Schema>(dialect),
	});
}
