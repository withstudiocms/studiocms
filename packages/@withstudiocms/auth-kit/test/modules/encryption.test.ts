import * as allure from 'allure-js-commons';
import { Effect, Layer } from 'effect';
import { describe, expect, test } from 'vitest';
import { PasswordModOptions } from '../../src/config.js';
import { EncryptionService } from '../../src/modules/encryption.js';
import { parentSuiteName, sharedTags } from '../test-utils.js';

const localSuiteName = 'Encryption Module Tests';

// Generate a 16-byte base64 key for AES-128-GCM
const keyBytes = new Uint8Array(16);
for (let i = 0; i < 16; i++) keyBytes[i] = i + 1;
const CMS_ENCRYPTION_KEY = Buffer.from(keyBytes).toString('base64');

const serviceLayer = EncryptionService.Make().pipe(
	Layer.provide(PasswordModOptions.Live({ CMS_ENCRYPTION_KEY }))
);

describe(parentSuiteName, async () => {
	const service = await Effect.runPromise(EncryptionService.pipe(Effect.provide(serviceLayer)));

	test('Encryption Module - encrypt and decrypt Uint8Array roundtrip', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('encrypt/decrypt Uint8Array Tests');
		await allure.tags(...sharedTags);

		const data = new TextEncoder().encode('StudioCMS encryption test');

		await allure.step('Should encrypt and decrypt Uint8Array correctly', async () => {
			const encrypted = await Effect.runPromise(service.encrypt(data));
			expect(encrypted).toBeInstanceOf(Uint8Array);
			expect(encrypted.length).toBeGreaterThan(32);

			const decrypted = await Effect.runPromise(service.decrypt(encrypted));
			expect(decrypted).toBeInstanceOf(Uint8Array);
			expect(new TextDecoder().decode(decrypted)).toBe('StudioCMS encryption test');
		});
	});

	test('Encryption Module - encryptString and decryptToString roundtrip', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('encryptString/decryptToString Tests');
		await allure.tags(...sharedTags);

		const plaintext = 'StudioCMS string encryption test';

		await allure.step('Should encrypt and decrypt string correctly', async () => {
			const encrypted = await Effect.runPromise(service.encryptString(plaintext));
			expect(encrypted).toBeInstanceOf(Uint8Array);

			const decrypted = await Effect.runPromise(service.decryptToString(encrypted));
			expect(decrypted).toBe(plaintext);
		});
	});

	test('Encryption Module - decrypt throws DecryptionError on invalid data', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('decrypt Error Handling Tests');
		await allure.tags(...sharedTags);

		const shortData = new Uint8Array(10);

		await allure.step('Should throw DecryptionError for too-short data', async () => {
			await expect(Effect.runPromise(service.decrypt(shortData))).rejects.toThrow();
		});
	});

	test('Encryption Module - decryptToString throws DecryptionError on invalid data', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('decryptToString Error Handling Tests');
		await allure.tags(...sharedTags);

		const shortData = new Uint8Array(10);

		await allure.step('Should throw DecryptionError for too-short data', async () => {
			await expect(Effect.runPromise(service.decryptToString(shortData))).rejects.toThrow();
		});
	});

	test('Encryption Module - encrypt and decrypt empty string', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('encrypt/decrypt empty string Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should encrypt and decrypt empty string correctly', async () => {
			const encrypted = await Effect.runPromise(service.encryptString(''));
			const string = await Effect.runPromise(service.decryptToString(encrypted));
			expect(string).toBe('');
		});
	});
});
