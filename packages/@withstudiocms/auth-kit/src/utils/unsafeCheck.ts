/** biome-ignore-all lint/suspicious/noTsIgnore: Working with auto-generated modules */
import { Context, Effect, Layer } from 'effect';
import { type CheckIfUnsafeError, useUnsafeCheckError } from '../errors';
// @ts-ignore - This is an Auto-generated module
import { isReservedPassword } from './lists/passwords';
// @ts-ignore - This is an Auto-generated module
import { isReservedUsername } from './lists/usernames';

/**
 * Interface representing the structure of the unsafe check utility.
 */
export interface UnsafeCheck {
	username: (val: string) => Effect.Effect<boolean, CheckIfUnsafeError, never>;
	password: (val: string) => Effect.Effect<boolean, CheckIfUnsafeError, never>;
}

/**
 * Effect that provides the unsafe check utility functions.
 */
const unsafeCheckEffect = Effect.fn(
	'@withstudiocms/auth-kit/src/utils/unsafeCheck.unsafeCheckEffect'
)(function* () {
	const username = (val: string) =>
		useUnsafeCheckError(
			() => isReservedUsername(val),
			'An unknown Error occurred when checking the username list'
		);

	const password = (val: string) =>
		useUnsafeCheckError(
			() => isReservedPassword(val),
			'An unknown Error occurred when checking the password list'
		);

	return {
		username,
		password,
	};
});

/**
 * A service class that provides utility functions to check if a value is unsafe,
 * such as being a reserved username or a password.
 *
 * @remarks
 * This service uses logging and effect-based programming to perform the checks.
 *
 * @example
 * ```typescript
 * const checkIfUnsafe = CheckIfUnsafe;
 * const isReservedUsername = yield* checkIfUnsafe.username('admin');
 * const isPassword = yield* checkIfUnsafe.password('123456');
 * ```
 */
export class CheckIfUnsafe extends Context.Service<CheckIfUnsafe, UnsafeCheck>()(
	'@withstudiocms/auth-kit/src/utils/unsafeCheck.CheckIfUnsafe'
) {
	static Make = (): Layer.Layer<CheckIfUnsafe, never, never> =>
		Layer.effect(this, unsafeCheckEffect());
}
