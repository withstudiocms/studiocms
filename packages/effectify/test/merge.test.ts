import * as allure from 'allure-js-commons';
import { Effect } from 'effect';
import { describe, expect, test } from 'vitest';
import { Merge, MergeError, merge, mergeInto } from '../src/merge.js';
import { parentSuiteName, sharedTags } from './test-utils.js';

const localSuiteName = 'Merge Utility Tests';

describe(parentSuiteName, () => {
	test('merge recursively combines records and concatenates arrays', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('merge Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should merge nested record values', async () => {
			const result = await Effect.runPromise(
				merge((combine) =>
					combine(
						{ config: { enabled: true, label: 'first' }, items: [1, 2] },
						{ config: { label: 'second' }, items: [3] }
					)
				)
			);

			const inferredResult: {
				config: { enabled: true; label: 'second' };
				items: Array<1 | 2 | 3>;
			} = result;
			void inferredResult;
			expect(result).toEqual({
				config: { enabled: true, label: 'second' },
				items: [1, 2, 3],
			});
		});
	});

	test('merge applies a custom array strategy and merges Maps and Sets', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('merge Customization Tests');
		await allure.tags(...sharedTags);

		await allure.step(
			'Should use custom array handling and combine collection values',
			async () => {
				const result = await Effect.runPromise(
					merge(
						(combine) =>
							combine(
								{
									items: ['a', 'b'],
									set: new Set(['a']),
									map: new Map([['count', 1]]),
								},
								{
									items: ['b', 'c'],
									set: new Set(['b']),
									map: new Map([['count', 2]]),
								}
							),
						{
							mergeArrays: (arrays) => [...new Set(arrays.flat())],
						}
					)
				);
				const customResult = await Effect.runPromise(
					merge((combine) => combine({ items: [1] }, { items: [2] }), {
						mergeArrays: () => ['custom'] as const,
					})
				);

				const inferredCollections: {
					items: string[];
					set: Set<string>;
					map: Map<string, number>;
				} = result;
				void inferredCollections;
				const inferredCustomResult: { items: readonly ['custom'] } = customResult;
				void inferredCustomResult;
				expect(result).toEqual({
					items: ['a', 'b', 'c'],
					set: new Set(['a', 'b']),
					map: new Map([['count', 2]]),
				});
			}
		);
	});

	test('merge preserves string index signature value types', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('merge Index Signature Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should keep nested string index values as strings', async () => {
			const result = await Effect.runPromise(
				merge((combine) =>
					combine(
						{ augments: { overview: 'Overview', saved: 'Saved' } },
						{ augments: { overview: 'Overview updated' } }
					)
				)
			);

			const expected: { augments: { [key: string]: string } } = result;
			void expected;
			expect(result).toEqual({
				augments: { overview: 'Overview updated', saved: 'Saved' },
			});
		});
	});

	test('mergeInto mutates and returns through the original target', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('mergeInto Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should apply the deep merge to the supplied target', async () => {
			const target = { settings: { theme: 'light', density: 'compact' }, enabled: false };
			const result = await Effect.runPromise(
				mergeInto(target, [{ settings: { theme: 'dark' }, enabled: true }])
			);

			const inferredResult: {
				settings: { theme: 'dark'; density: string };
				enabled: true;
			} = result;
			void inferredResult;
			expect(target).toEqual({
				settings: { theme: 'dark', density: 'compact' },
				enabled: true,
			});
		});
	});

	test('merge wraps thrown callback failures in MergeError', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('merge Error Handling Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should expose a typed merge failure', async () => {
			await expect(
				Effect.runPromise(
					merge(() => {
						throw new Error('merge callback failed');
					})
				)
			).rejects.toMatchObject({
				_tag: 'effectify/merge.MergeError',
				message: 'Failed to run merge: merge callback failed',
			});
		});
	});

	test('Merge service provides the standalone merge utility', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('Merge Service Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should merge values through the service layer', async () => {
			const program = Effect.gen(function* () {
				const service = yield* Merge;
				return yield* service.merge((combine) => combine({ a: 1 }, { b: 2 }));
			}).pipe(Effect.provide(Merge.Make()));

			const result = await Effect.runPromise(program);
			const inferredResult: { a: 1; b: 2 } = result;
			void inferredResult;
			expect(result).toEqual({ a: 1, b: 2 });
		});
	});
});
