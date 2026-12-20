import { randomUUID } from 'node:crypto';
import * as allure from 'allure-js-commons';
import { Schema } from 'effect';
import { describe, expect, test } from 'vitest';
import { persistentAtom, persistentMap, testRegistry } from '../src/stores.js';
import { parentSuiteName, sharedTags } from './test-utils.js';

const localSuiteName = 'Persistent Store Tests';

describe(parentSuiteName, () => {
	test('persistentAtom uses its default, updates, and restores encoded values', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('persistentAtom Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should persist a decoded value using its schema codec', async () => {
			const key = `effectify/test/stores/${randomUUID()}`;
			const schema = Schema.NumberFromString;
			const atom = persistentAtom({
				key,
				schema,
				defaultValue: () => 10,
			});

			expect(testRegistry.get(atom)).toBe(10);
			testRegistry.set(atom, 42);
			expect(testRegistry.get(atom)).toBe(42);

			const restoredAtom = persistentAtom({
				key,
				schema,
				defaultValue: () => 0,
			});
			expect(testRegistry.get(restoredAtom)).toBe(42);
		});
	});

	test('persistentMap exposes defaults and updates individual keys', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('persistentMap Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should update a key and reflect it in the combined atom', async () => {
			const stores = persistentMap(
				`effectify/test/stores/${randomUUID()}/`,
				{
					count: Schema.NumberFromString,
					label: Schema.String,
				},
				{
					count: 1,
					label: 'default',
				},
				testRegistry
			);

			expect(testRegistry.get(stores.atom)).toEqual({ count: 1, label: 'default' });
			stores.setKey('count', 7);

			expect(testRegistry.get(stores.key('count'))).toBe(7);
			expect(testRegistry.get(stores.atom)).toEqual({ count: 7, label: 'default' });
		});
	});
});
