import type { DBClientInterface } from '@withstudiocms/kysely';
import { Context, Effect, Layer, Logger } from 'effect';
import { CacheService, type CacheServiceModules, type CacheStores } from 'effectify/cache';
import { Merge } from 'effectify/merge';
import {
	DBClientLive,
	makeSDKContext,
	type SDKContext,
	type SDKDefaults,
	type StorageManagerResolver,
} from './context';
import type { StudioCMSSDKError } from './errors';
import { makeLogger, setLoggerLevel } from './lib/logger';
import { Modules, moduleDeps, type SDKModules } from './modules/index';
import type { StudioCMSDatabaseSchema } from './tables';

export * from './context';

/**
 * Logger Layer
 */
const loggerLayer = Logger.layer([makeLogger]);

/**
 * SDK Dependencies Layer
 */
export const SDKBaseDependencies = Layer.mergeAll(
	CacheService.Make(),
	Merge.Make(),
	setLoggerLevel,
	loggerLayer
);

/**
 * StudioCMS SDK Core Interface
 */
export interface StudioCMSSDKCore extends SDKModules {
	dbService: DBClientInterface<StudioCMSDatabaseSchema>;
	cache: CacheServiceModules;
	run: <A, E>(effect: Effect.Effect<A, E>, options?: Effect.RunOptions | undefined) => Promise<A>;
}

const mergedSDKDeps = Layer.provideMerge(moduleDeps, SDKBaseDependencies);

/**
 * Base Effect for the StudioCMS SDK Core
 */
const coreBase: Effect.Effect<
	StudioCMSSDKCore,
	StudioCMSSDKError,
	CacheStores | DBClientLive | StorageManagerResolver | SDKDefaults
> = Effect.all({
	dbService: DBClientLive,
	cache: CacheService,
	run: Effect.succeed(Effect.runPromise),
	...Modules,
	// We have to provide the module deps first or the CacheService won't have its dependencies satisfied.
}).pipe(Effect.provide(mergedSDKDeps));

/**
 * Creates an Effect for the StudioCMS SDK Core using the given SDK context.
 */
export const makeEffect = (
	context: SDKContext
): Effect.Effect<StudioCMSSDKCore, StudioCMSSDKError, never> =>
	coreBase.pipe(Effect.provide(makeSDKContext(context)));

/**
 * StudioCMS SDK Service
 */
export class StudioCMSSDK extends Context.Service<StudioCMSSDK, StudioCMSSDKCore>()(
	'StudioCMSSDK'
) {
	/**
	 * Provides a Layer for the StudioCMS SDK Service using the given SDK context.
	 */
	static Make = (context: SDKContext): Layer.Layer<StudioCMSSDK, StudioCMSSDKError, never> =>
		Layer.effect(this, makeEffect(context));
}
