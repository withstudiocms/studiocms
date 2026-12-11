import * as allure from 'allure-js-commons';
import { Duration, Effect, Layer } from 'effect';
import { beforeEach, describe, expect, test } from 'vitest';
import {
	CacheMissError,
	CacheService,
	type CacheServiceModules,
	CacheStores,
	type CacheStoresService,
	returnNonNull,
} from '../src/cache.js';
import { parentSuiteName, sharedTags } from './test-utils.js';

const localSuiteName = 'Cache Service Tests';

describe(parentSuiteName, () => {
	let stores: CacheStoresService;
	let cache: CacheServiceModules;

	beforeEach(async () => {
		stores = {
			store: new Map(),
			tagIndex: new Map(),
		};
		const layer = CacheService.Make().pipe(Layer.provide(CacheStores.Make(stores)));
		cache = await Effect.runPromise(CacheService.pipe(Effect.provide(layer)));
	});

	test('Cache - get returns null for a missing key', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('get Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should return null when the key is not cached', async () => {
			expect(await Effect.runPromise(cache.get('missing'))).toBeNull();
		});
	});

	test('Cache - set stores values and get retrieves them', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('set/get Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should store and retrieve a value by key', async () => {
			const value = { name: 'cached value' };
			await Effect.runPromise(cache.set('item', value));

			expect(await Effect.runPromise(cache.get('item'))).toEqual(value);
		});
	});

	test('Cache - set uses the default TTL and reports entry status', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('getCacheStatus Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should return timestamps, default TTL, and tags', async () => {
			await Effect.runPromise(cache.set('item', 'value', { tags: ['article', 'home'] }));
			const status = await Effect.runPromise(cache.getCacheStatus('item'));

			if (!status) throw new Error('Expected cache status for the stored key');

			expect(status.expiresAt).toBeInstanceOf(Date);
			expect(status.lastUpdatedAt).toBeInstanceOf(Date);
			expect(status.expiresAt.getTime() - status.lastUpdatedAt.getTime()).toBe(
				Duration.toMillis(Duration.minutes(5))
			);
			expect(status?.tags).toEqual(new Set(['article', 'home']));
		});
	});

	test('Cache - delete removes a key and its tag references', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('delete Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should remove the entry and index references', async () => {
			await Effect.runPromise(cache.set('item', 'value', { tags: ['article'] }));
			await Effect.runPromise(cache.delete('item'));

			expect(await Effect.runPromise(cache.get('item'))).toBeNull();
			expect(stores.tagIndex.get('article')?.has('item')).toBe(false);
		});
	});

	test('Cache - invalidateTags removes entries matching any supplied tag', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('invalidateTags Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should remove tagged entries and preserve unrelated entries', async () => {
			await Effect.runPromise(cache.set('first', 1, { tags: ['article'] }));
			await Effect.runPromise(cache.set('second', 2, { tags: ['home'] }));
			await Effect.runPromise(cache.set('unrelated', 3, { tags: ['footer'] }));
			await Effect.runPromise(cache.invalidateTags(['article', 'home']));

			expect(await Effect.runPromise(cache.get('first'))).toBeNull();
			expect(await Effect.runPromise(cache.get('second'))).toBeNull();
			expect(await Effect.runPromise(cache.get('unrelated'))).toBe(3);
			expect(stores.tagIndex.has('article')).toBe(false);
			expect(stores.tagIndex.has('home')).toBe(false);
		});
	});

	test('Cache - clear removes all entries and tag indexes', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('clear Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should clear both backing stores', async () => {
			await Effect.runPromise(cache.set('first', 1, { tags: ['article'] }));
			await Effect.runPromise(cache.set('second', 2, { tags: ['home'] }));
			await Effect.runPromise(cache.clear());

			expect(stores.store.size).toBe(0);
			expect(stores.tagIndex.size).toBe(0);
		});
	});

	test('Cache - get removes expired entries', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('Expiration Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should return null and evict an expired entry', async () => {
			stores.store.set('expired', {
				value: 'stale',
				expiresAt: 0,
				lastUpdatedAt: 0,
				tags: new Set(['article']),
			});

			expect(await Effect.runPromise(cache.get('expired'))).toBeNull();
			expect(stores.store.has('expired')).toBe(false);
		});
	});

	test('Cache - getCacheStatus returns null and removes expired entries', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('getCacheStatus Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should report null for an expired entry', async () => {
			stores.store.set('expired', {
				value: 'stale',
				expiresAt: 0,
				lastUpdatedAt: 0,
				tags: new Set(),
			});

			expect(await Effect.runPromise(cache.getCacheStatus('expired'))).toBeNull();
			expect(stores.store.has('expired')).toBe(false);
		});
	});

	test('Cache - memoize caches successful results', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('memoize Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should evaluate the effect once and reuse its result', async () => {
			let evaluations = 0;
			const effect = Effect.sync(() => {
				evaluations += 1;
				return { count: evaluations };
			});
			const first = await Effect.runPromise(cache.memoize('memoized', effect));
			const second = await Effect.runPromise(cache.memoize('memoized', effect));

			expect(first).toEqual({ count: 1 });
			expect(second).toEqual(first);
			expect(evaluations).toBe(1);
		});
	});

	test('Cache - memoize does not cache failed effects', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('memoize Error Handling Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should preserve the error and leave the key uncached', async () => {
			const error = new Error('cache computation failed');
			await expect(Effect.runPromise(cache.memoize('failed', Effect.fail(error)))).rejects.toBe(
				error
			);

			expect(await Effect.runPromise(cache.get('failed'))).toBeNull();
		});
	});

	test('Cache - returnNonNull fails with CacheMissError for null', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('returnNonNull Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should fail when the value is null', async () => {
			await expect(Effect.runPromise(returnNonNull(null))).rejects.toBeInstanceOf(CacheMissError);
		});
	});
});
