import { createCipheriv, createDecipheriv } from 'node:crypto';
import { DynamicBuffer } from '@withstudiocms/internal_helpers/binary';
import { decodeBase64 } from '@withstudiocms/internal_helpers/encoding';
import { Context, Effect, Layer } from 'effect';
import { PasswordModOptions } from '../config';
import {
	type DecryptionError,
	type EncryptionError,
	useDecryptionError,
	useEncryptionError,
} from '../errors';

/**
 * Interface representing an encryption module with AES-128-GCM encryption and decryption capabilities.
 */
export interface EncryptionModule {
	/**
	 * Encrypts the given data using AES-128-GCM encryption.
	 *
	 * @param data - The data to be encrypted as a Uint8Array.
	 * @returns The encrypted data as a Uint8Array, which includes the initialization vector (IV),
	 *          the encrypted content, and the authentication tag.
	 */
	encrypt: (
		data: Uint8Array<ArrayBufferLike>
	) => Effect.Effect<Uint8Array<ArrayBufferLike>, EncryptionError, never>;
	/**
	 * Encrypts a given string and returns the encrypted data as a Uint8Array.
	 *
	 * @param data - The string to be encrypted.
	 * @returns The encrypted data as a Uint8Array.
	 */
	encryptString: (
		data: string
	) => Effect.Effect<Uint8Array<ArrayBufferLike>, EncryptionError, never>;
	/**
	 * Decrypts the given encrypted data using AES-128-GCM.
	 *
	 * @param encrypted - The encrypted data as a Uint8Array. The data must be at least 33 bytes long.
	 * @returns The decrypted data as a Uint8Array.
	 * @throws Will throw an error if the encrypted data is less than 33 bytes.
	 */
	decrypt: (
		data: Uint8Array<ArrayBufferLike>
	) => Effect.Effect<Uint8Array<ArrayBufferLike>, DecryptionError, never>;
	/**
	 * Decrypts the given Uint8Array data and returns the result as a string.
	 *
	 * @param data - The encrypted data as a Uint8Array.
	 * @returns The decrypted data as a string.
	 */
	decryptToString: (
		data: Uint8Array<ArrayBufferLike>
	) => Effect.Effect<string, DecryptionError, never>;
}

/**
 * Creates an encryption effect using the provided CMS encryption key.
 *
 * @param CMS_ENCRYPTION_KEY - The base64-encoded CMS encryption key.
 * @returns An effect that provides the encryption module.
 */
const makeEncryptionEffect = Effect.fn(
	'@withstudiocms/auth-kit/src/modules/encryption.makeEncryptionEffect'
)(function* () {
	const passwordModOptions = yield* PasswordModOptions;

	/**
	 * Get the encryption key
	 * @private
	 */
	const getKey = useEncryptionError(() => decodeBase64(passwordModOptions.CMS_ENCRYPTION_KEY));

	/**
	 * The encryption key
	 * @private
	 */
	const _key = yield* getKey;

	// Validate key length for AES-128-GCM (16 bytes)
	/* v8 ignore next 5 */
	yield* useEncryptionError(() => {
		if (_key.byteLength !== 16) {
			throw new Error('CMS_ENCRYPTION_KEY must decode to 16 bytes for aes-128-gcm');
		}
	});

	/**
	 * The encryption algorithm
	 * @private
	 */
	const _algorithm = 'aes-128-gcm';

	const encrypt = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/encryption.makeEncryptionEffect.encrypt'
	)((data: Uint8Array) =>
		useEncryptionError(() => {
			const iv = new Uint8Array(16);
			crypto.getRandomValues(iv);
			const cipher = createCipheriv(_algorithm, _key, iv);
			const encrypted = new DynamicBuffer(0);
			encrypted.write(iv);
			encrypted.write(cipher.update(data));
			encrypted.write(cipher.final());
			encrypted.write(cipher.getAuthTag());
			return encrypted.bytes();
		})
	);

	const encryptString = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/encryption.makeEncryptionEffect.encryptString'
	)((data: string) =>
		useEncryptionError(() => new TextEncoder().encode(data)).pipe(Effect.flatMap(encrypt))
	);

	const decrypt = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/encryption.makeEncryptionEffect.decrypt'
	)((data: Uint8Array) =>
		useDecryptionError(() => {
			const IV_LEN = 16;
			const TAG_LEN = 16;
			const MAX_LEN = IV_LEN + TAG_LEN;
			if (data.byteLength < MAX_LEN) {
				throw new Error('Invalid data');
			}
			const decipher = createDecipheriv(_algorithm, _key, data.slice(0, IV_LEN));
			decipher.setAuthTag(data.slice(data.byteLength - TAG_LEN));
			const decrypted = new DynamicBuffer(0);
			decrypted.write(decipher.update(data.slice(IV_LEN, data.byteLength - TAG_LEN)));
			decrypted.write(decipher.final());
			return decrypted.bytes();
		})
	);

	const decryptToString = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/encryption.makeEncryptionEffect.decryptToString'
	)((data: Uint8Array) =>
		decrypt(data).pipe(
			Effect.flatMap((decoded) => useDecryptionError(() => new TextDecoder().decode(decoded)))
		)
	);

	return {
		encrypt,
		encryptString,
		decrypt,
		decryptToString,
	};
});

/**
 * Service class for encryption using AES-128-GCM.
 */
export class EncryptionService extends Context.Service<EncryptionService, EncryptionModule>()(
	'@withstudiocms/auth-kit/src/modules/encryption.EncryptionService'
) {
	/**
	 * Creates a layer for the encryption service using the provided CMS encryption key.
	 *
	 * @param CMS_ENCRYPTION_KEY - The base64-encoded CMS encryption key.
	 * @returns A layer that provides the encryption service.
	 */
	static Make = (): Layer.Layer<EncryptionService, EncryptionError, PasswordModOptions> =>
		Layer.effect(this, makeEncryptionEffect());
}
