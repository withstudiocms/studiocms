import { randomBytes } from 'node:crypto';
import { Context, Effect, Layer } from 'effect';
import { FetchHttpClient, type HttpClientError } from 'effect/http';
import type { CheckIfUnsafeError, PasswordError } from '../errors';
import {
	breakSecurePassword,
	buildSecurePassword,
	checkPwnedDB,
	constantTimeEqual,
	PASS_GEN1_0_PREFIX,
	verifyPasswordLength,
	verifySafe,
} from '../utils/password';
import { Scrypt, type ScryptError } from '../utils/scrypt';
import { CheckIfUnsafe } from '../utils/unsafeCheck';

/**
 * Interface for the password module.
 *
 * Provides methods for hashing passwords, verifying password hashes, and checking password strength.
 */
export interface PasswordModule {
	/**
	 * Hashes a plain text password using script.
	 *
	 * @param password - The plain text password to hash.
	 * @returns A promise that resolves to the hashed password.
	 */
	hashPassword: (
		password: string,
		_salt?: string | undefined
	) => Effect.Effect<string, ScryptError, never>;
	/**
	 * Verifies if the provided password matches the hashed password.
	 *
	 * @param hash - The hashed password to compare against.
	 * @param password - The plain text password to verify.
	 * @returns A promise that resolves to a boolean indicating whether the password matches the hash.
	 */
	verifyPasswordHash: (
		hash: string,
		password: string
	) => Effect.Effect<boolean, ScryptError | PasswordError, never>;
	/**
	 * Verifies the strength of a given password.
	 *
	 * The password must meet the following criteria:
	 * - Be between 6 and 255 characters in length.
	 * - Not be a known unsafe password.
	 * - Not be found in the pwned password database.
	 *
	 * @param pass - The password to verify.
	 * @returns A promise that resolves to `true` if the password is strong/secure enough, otherwise `false`.
	 */
	verifyPasswordStrength: (
		pass: string
	) => Effect.Effect<
		string | true,
		PasswordError | CheckIfUnsafeError | HttpClientError.HttpClientError,
		never
	>;
}

/**
 * Layer containing the dependencies required for password strength verification.
 */
const passwordStrengthDeps = Layer.merge(CheckIfUnsafe.Make(), FetchHttpClient.layer);

/**
 * Creates an effectful password service using the Scrypt implementation.
 *
 * @returns An effect that yields the password service with hashing, verification, and strength checking methods.
 */
const makePasswordServiceEffect = Effect.fn(
	'@withstudiocms/auth-kit/src/modules/password.makePasswordServiceEffect'
)(function* () {
	const scrypt = yield* Scrypt;

	const hashPassword = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/password.makePasswordServiceEffect.hashPassword'
	)(function* (password: string, _salt?: string) {
		const salt = _salt || randomBytes(16).toString('hex');
		const hash = yield* scrypt.run(password + salt);
		return yield* buildSecurePassword({
			generation: PASS_GEN1_0_PREFIX,
			salt,
			hash: hash.toString('hex'),
		});
	});

	const verifyPasswordHash = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/password.makePasswordServiceEffect.verifyPasswordHash'
	)(function* (hash: string, password: string) {
		const { salt } = yield* breakSecurePassword(hash);
		const newHash = yield* hashPassword(password, salt);
		return constantTimeEqual(hash, newHash);
	});

	const verifyPasswordStrength = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/password.makePasswordServiceEffect.verifyPasswordStrength'
	)(function* (pass: string) {
		const [lengthCheck, unsafeCheck, pwnedCheck] = yield* Effect.all([
			verifyPasswordLength(pass),
			verifySafe(pass),
			checkPwnedDB(pass),
		]);

		if (lengthCheck) return lengthCheck;
		if (unsafeCheck) return unsafeCheck;
		if (pwnedCheck) return pwnedCheck;

		return true;
	}, Effect.provide(passwordStrengthDeps));

	return {
		hashPassword,
		verifyPasswordHash,
		verifyPasswordStrength,
	};
});

/**
 * Password service class that provides access to the password module.
 */
export class PasswordService extends Context.Service<PasswordService, PasswordModule>()(
	'@withstudiocms/auth-kit/src/modules/password.PasswordService'
) {
	/**
	 * Creates a layer for the password service using the Scrypt implementation.
	 *
	 * @returns A layer that provides the password service.
	 */
	static Make = (): Layer.Layer<PasswordService, never, Scrypt> =>
		Layer.effect(this, makePasswordServiceEffect());
}
