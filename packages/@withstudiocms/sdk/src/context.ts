import type { DBClientInterface } from '@withstudiocms/kysely/client';
import { Context, Layer } from 'effect';
import { CacheStores, type CacheStoresService } from 'effectify/cache';
import type { StudioCMSDatabaseSchema } from './tables.js';
import type { SDKDefaultOpts } from './types.js';

/**
 * Context tag representing the database client interface for StudioCMS.
 *
 * This tag can be used to access the database client instance throughout the SDK,
 * allowing for database operations to be performed in a type-safe manner.
 */
export class DBClientLive extends Context.Service<
	DBClientLive,
	DBClientInterface<StudioCMSDatabaseSchema>
>()('@withstudiocms/sdk/context/DBClientLive') {
	static Live = (db: DBClientInterface<StudioCMSDatabaseSchema>) => Layer.succeed(this, db);
}

/**
 * Context tag representing the default SDK options.
 *
 * This tag can be used to access default configuration options for the SDK,
 * such as default user settings.
 */
export class SDKDefaults extends Context.Service<SDKDefaults, SDKDefaultOpts>()(
	'@withstudiocms/sdk/context/SDKDefaults'
) {
	static Live = (opts: SDKDefaultOpts) => Layer.succeed(this, opts);
}

/**
 * Interface representing the SDK context, combining the database client and default options.
 */
export interface SDKContext {
	db: DBClientInterface<StudioCMSDatabaseSchema>;
	defaults: SDKDefaultOpts;
	cache: CacheStoresService;
	storageManagerResolver: (identifier: string) => Promise<string>;
}

/**
 * Context tag representing the storage manager resolver function.
 *
 * This tag can be used to access the function responsible for resolving storage manager URLs
 * based on given identifiers.
 */
export class StorageManagerResolver extends Context.Service<
	StorageManagerResolver,
	SDKContext['storageManagerResolver']
>()('@withstudiocms/sdk/context/StorageManagerResolver') {
	static Live = (resolver: SDKContext['storageManagerResolver']) => Layer.succeed(this, resolver);
}

/**
 * Combines the database client and SDK default options into a single SDK context layer.
 *
 * @param context - An object containing the database client and default SDK options.
 * @returns A merged layer that provides both the DBClient and SDKDefaults context tags.
 */
export const makeSDKContext = (context: SDKContext) =>
	Layer.mergeAll(
		DBClientLive.Live(context.db),
		SDKDefaults.Live(context.defaults),
		CacheStores.Make(context.cache),
		StorageManagerResolver.Live(context.storageManagerResolver)
	);
