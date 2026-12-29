import { site } from 'astro:config/server';
import config from 'studiocms:config';
import {
	makeEffect as makeSDKEffect,
	type SDKContext,
	StudioCMSSDK,
	type StudioCMSSDKCore,
} from '@withstudiocms/sdk';
import type { StudioCMSSDKError } from '@withstudiocms/sdk/errors.js';
import { Effect, Layer } from 'effect';
import type { CacheEntry } from 'effectify/cache';
import { GhostUserDefaults, NotificationSettingsDefaults } from '../../consts.js';
import { getDbClient } from '../../db/index.js';
import { DBClientInitializationError, SDKInitializationError } from '../../errors.js';
import { isStorageIdentifier, resolveStorageIdentifier } from '../../storage-api.js';

export { DBClientInitializationError, SDKInitializationError };

/**
 * Type representing the live StudioCMS SDK Core Effect without requirements,
 * with specific error types for database client and SDK initialization failures.
 */
export type SDKCoreLive = Effect.Effect<
	StudioCMSSDKCore,
	StudioCMSSDKError | DBClientInitializationError | SDKInitializationError,
	never
>;

const cacheStore = new Map<string, CacheEntry<unknown>>();
const cacheTagIndex = new Map<string, Set<string>>();

/**
 * Builds the SDK context using the provided database client.
 *
 * @param db - The database client to be used in the SDK context.
 * @returns An Effect that produces the SDK context with the database client and default settings.
 */
export const buildSDKContext = Effect.fn((db: SDKContext['db']) =>
	Effect.try({
		try: () =>
			({
				db,
				defaults: {
					GhostUserDefaults,
					NotificationSettingsDefaults,
				},
				cache: {
					store: cacheStore,
					tagIndex: cacheTagIndex,
				},
				storageManagerResolver: async (identifier: string) => {
					// Validate the identifier format before resolving
					if (!isStorageIdentifier(identifier)) {
						console.error(`Invalid storage-file identifier: ${identifier}`);
						return identifier;
					}

					// Resolve the storage identifier to a URL
					return await resolveStorageIdentifier(identifier, {
						baseUrl: site || 'http://localhost:4321',
					});
				},
			}) as SDKContext,
		catch: (error) => new SDKInitializationError({ cause: error }),
	})
);

/**
 * The main StudioCMS SDK Core Effect.
 *
 * @remarks
 * This Effect initializes the database client based on the configured dialect,
 * and then creates the StudioCMS SDK Core using the database client and default settings.
 */
export const SDKCore: SDKCoreLive = getDbClient(config.db.dialect).pipe(
	Effect.catch((cause) => new DBClientInitializationError({ cause })),
	Effect.flatMap(buildSDKContext),
	Effect.flatMap(makeSDKEffect)
);

/**
 * The main StudioCMS SDK Core Layer.
 *
 * @remarks
 * This layer initializes the database client, builds the SDK context, and then creates the StudioCMS SDK Core.
 */
export const SDKCoreLayer: Layer.Layer<
	StudioCMSSDK,
	StudioCMSSDKError | DBClientInitializationError | SDKInitializationError,
	never
> = getDbClient(config.db.dialect).pipe(
	Effect.catch((cause) => new DBClientInitializationError({ cause })),
	Effect.flatMap(buildSDKContext),
	Effect.map(StudioCMSSDK.Make),
	Layer.unwrap
);

/**
 * Converts the `SDKCore` effect to a vanilla JavaScript object by removing the `_tag` property.
 *
 * @remarks
 * This function uses `Effect.gen` to yield the `SDKCore` effect, destructures the result to exclude the `_tag` property,
 * and then passes the remaining core properties to `runEffect`.
 *
 * @returns A promise that resolves to the core properties of `SDKCore` as a plain JavaScript object.
 */
export const SDKCoreJs: StudioCMSSDKCore = await Effect.runPromise(SDKCore);
