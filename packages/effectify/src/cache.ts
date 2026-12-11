import { Clock, Context, Data, Duration, Effect, Layer } from 'effect';

/**
 * Represents a cache entry with a value, expiration time, and associated tags.
 *
 * @template A - The type of the cached value.
 */
export interface CacheEntry<A> {
	value: A;
	expiresAt: number;
	lastUpdatedAt: number; // Timestamp of last update
	tags: Set<string>; // For tag-based invalidation
}

/**
 * Represents the status of a cache entry, including expiration and tags.
 */
export interface CacheEntryStatus {
	expiresAt: Date;
	lastUpdatedAt: Date;
	tags: Set<string>;
}

/**
 * Represents the underlying storage for the cache, including the main store and a tag index.
 */
export interface CacheStoresService {
	store: Map<string, CacheEntry<unknown>>;
	tagIndex: Map<string, Set<string>>;
}

/**
 * Error indicating that a requested cache entry was not found.
 */
export class CacheMissError extends Data.TaggedError('effectify/cache.CacheMissError')<{
	cause?: unknown;
}> {}

/**
 * Helper function to return a non-null value or fail with CacheMissError.
 *
 * @template A - The type of the value.
 * @param value - The value to check.
 * @returns An Effect that yields the value or fails with CacheMissError.
 */
export const returnNonNull = <A>(value: A | null): Effect.Effect<A, CacheMissError> =>
	value !== null
		? Effect.succeed(value)
		: Effect.fail(new CacheMissError({ cause: 'value returned null' }));

/**
 * Represents the cache stores service as a context service.
 */
export class CacheStores extends Context.Service<CacheStores, CacheStoresService>()(
	'effectify/cache.CacheStores'
) {
	/**
	 * Creates a Layer that provides the cache stores service.
	 *
	 * @param cache - The cache stores service instance.
	 * @returns A Layer that provides the cache stores service.
	 */
	static Make = (cache: CacheStoresService) => Layer.succeed(this, cache);
}

/**
 * Represents the cache service modules with various cache operations.
 */
export interface CacheServiceModules {
	/**
	 * Retrieves a value from the cache by key.
	 *
	 * @template A - The type of the cached value.
	 * @param key - The key to retrieve.
	 * @returns An effect that yields the cached value or null if not found/expired.
	 */
	get: <A>(key: string) => Effect.Effect<A | null, never, never>;
	/**
	 * Sets a value in the cache with optional TTL and tags.
	 *
	 * @template A - The type of the cached value.
	 * @param key - The key to set.
	 * @param value - The value to cache.
	 * @param options - Optional settings including TTL and tags.
	 * @returns An effect that completes when the value is set.
	 */
	set: <A>(
		key: string,
		value: A,
		options?:
			| {
					ttl?: Duration.Duration | undefined;
					tags?: string[];
			  }
			| undefined
	) => Effect.Effect<void, never, never>;
	/**
	 * Deletes a key from the cache.
	 *
	 * @param key - The key to delete.
	 * @returns An effect that completes when the key is deleted.
	 */
	delete: (key: string) => Effect.Effect<void, never, never>;
	/**
	 * Invalidates all cache entries associated with the given tags.
	 *
	 * @param tags - The tags to invalidate.
	 * @returns An effect that completes when the tags are invalidated.
	 */
	invalidateTags: (tags: string[]) => Effect.Effect<void, never, never>;
	/**
	 * Clears the entire cache and tag index.
	 *
	 * @returns An effect that completes when the cache is cleared.
	 */
	clear: () => Effect.Effect<void, never, never>;
	/**
	 * Memoizes the result of an effect under a given key with optional TTL and tags.
	 *
	 * @param key - The cache key.
	 * @param effect - The effect to memoize.
	 * @param options - Optional settings including TTL and tags.
	 * @returns An effect that yields the memoized result.
	 */
	memoize: <A, E, R>(
		key: string,
		effect: Effect.Effect<A, E, R>,
		options?: {
			ttl?: Duration.Duration;
			tags?: string[];
		}
	) => Effect.Effect<A, E, R>;
	/**
	 * Retrieves the status of a cache entry by key.
	 *
	 * @param id - The cache key.
	 * @returns An effect that yields the CacheEntryStatus or null if not found.
	 */
	getCacheStatus: (id: string) => Effect.Effect<
		{
			expiresAt: Date;
			lastUpdatedAt: Date;
			tags: Set<string>;
		} | null,
		never,
		never
	>;
}

/**
 * Creates the cache service effect.
 */
const makeCacheServiceEffect = Effect.fn('effectify/cache.makeCacheServiceEffect')(function* () {
	const { store, tagIndex } = yield* CacheStores;

	const get = <A>(key: string) =>
		Effect.gen(function* () {
			const now = yield* Clock.currentTimeMillis;
			const entry = store.get(key) as CacheEntry<A> | undefined;

			if (entry === undefined || entry === null) return null;
			if (entry.expiresAt < now) {
				store.delete(key);
				return null;
			}

			return entry.value;
		});

	const set = <A>(key: string, value: A, options?: { ttl?: Duration.Duration; tags?: string[] }) =>
		Effect.gen(function* () {
			const now = yield* Clock.currentTimeMillis;
			const ttl = options?.ttl ?? Duration.minutes(5);
			const tags = new Set(options?.tags ?? []);

			const expiresAt = now + Duration.toMillis(ttl);
			store.set(key, { value, expiresAt, tags, lastUpdatedAt: now });

			// Update tag index
			for (const tag of tags) {
				if (!tagIndex.has(tag)) {
					tagIndex.set(tag, new Set());
				}
				tagIndex.get(tag)?.add(key);
			}
		});

	const deleteKey = (key: string) =>
		Effect.sync(() => {
			const entry = store.get(key);
			if (entry) {
				// Remove from tag index
				for (const tag of entry.tags) {
					tagIndex.get(tag)?.delete(key);
				}
			}
			store.delete(key);
		});

	const invalidateTags = (tags: string[]) =>
		Effect.sync(() => {
			for (const tag of tags) {
				const keys = tagIndex.get(tag);
				if (keys) {
					for (const key of keys) {
						store.delete(key);
					}
					tagIndex.delete(tag);
				}
			}
		});

	const clear = () =>
		Effect.sync(() => {
			store.clear();
			tagIndex.clear();
		});

	const memoize = <A, E, R>(
		key: string,
		effect: Effect.Effect<A, E, R>,
		options?: {
			ttl?: Duration.Duration;
			tags?: string[];
		}
	): Effect.Effect<A, E, R> =>
		get<A>(key).pipe(
			Effect.flatMap(returnNonNull),
			Effect.catchTag('effectify/cache.CacheMissError', () =>
				effect.pipe(Effect.tap((result) => set<A>(key, result, options)))
			)
		);

	const getCacheStatus = Effect.fn((id: string) =>
		Effect.gen(function* () {
			const now = yield* Clock.currentTimeMillis;
			const entry = store.get(id);
			if (!entry || entry.expiresAt < now) {
				if (entry && entry.expiresAt < now) {
					store.delete(id); // Clean up expired entry
				}
				return null;
			}
			return {
				expiresAt: new Date(entry.expiresAt),
				lastUpdatedAt: new Date(entry.lastUpdatedAt),
				tags: entry.tags,
			};
		})
	);

	return {
		get,
		set,
		delete: deleteKey,
		invalidateTags,
		clear,
		memoize,
		getCacheStatus,
	};
});

/**
 * The CacheService class provides access to the cache service modules.
 */
export class CacheService extends Context.Service<CacheService, CacheServiceModules>()(
	'effectify/cache.CacheService'
) {
	/**
	 * Creates a Layer for the CacheService using the provided CacheStoresService.
	 */
	static Make = (): Layer.Layer<CacheService, never, CacheStores> =>
		Layer.effect(this, makeCacheServiceEffect());
}
